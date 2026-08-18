"""Build the seamless doodle tile used as the page background.

Takes the hand-drawn PNGs in a source folder and composites them into one
tiling image. Two things it has to get right:

1. Seamlessness. Every doodle is pasted again at each wrapped offset, so
   anything crossing an edge reappears on the opposite one and the tile repeats
   with no visible grid.

2. Polarity. The drawings are black ink on white, meant for a light page. On a
   near-black page you cannot simply tint them: the white fill would become a
   solid blob and swallow the linework. So each pixel's *luminance* becomes its
   alpha instead -- ink (dark) turns into an opaque light stroke, the white fill
   turns fully transparent, and the pencil shading in between survives as
   partial alpha. The result is light line art on nothing, which is what a dark
   background needs.

    python tools/make_pattern.py [source_dir]

Writes frontend/public/patterns/pizza-doodles.webp. Strokes come out white; the
layer that uses it sets the real opacity in CSS, so its strength can be tuned
without regenerating.
"""

import pathlib
import random
import sys

from PIL import Image, ImageChops, ImageFilter

if len(sys.argv) < 2:
    raise SystemExit(
        "usage: python tools/make_pattern.py <folder-of-doodle-pngs>
"
        "The source drawings are third-party art and are not kept in this repo, "
        "only the tile built from them."
    )
SRC = pathlib.Path(sys.argv[1])
OUT = pathlib.Path(__file__).resolve().parents[1] / "frontend/public/patterns/pizza-doodles.webp"

# The tile renders at ~1.6x its display size. A background texture sitting at
# 17% opacity does not need a full 2x retina tile, the extra pixels cost real
# kilobytes and buy nothing anyone can see at that contrast.
TILE = 1000
# Longest edge each doodle is scaled to, before its own random variation.
BASE = 150
# Clear space kept between two doodles' bounding circles.
GAP = 10
# Placement gives up on a candidate after this many random throws, and stops
# filling the tile once this many candidates in a row have been refused.
ATTEMPTS = 600
GIVE_UP = 12
# A ceiling, so a small doodle set cannot fill the tile to the point of noise.
MAX_DOODLES = 26

rng = random.Random(20260818)


def to_light_lines(img: Image.Image) -> Image.Image:
    """Black-ink-on-white -> white lines on transparent.

    Luminance becomes alpha (inverted), multiplied by whatever transparency the
    source already had, so the cut-out background stays cut out.
    """
    rgba = img.convert("RGBA")
    grey = rgba.convert("L")
    # Dark pixel -> high alpha. White fill -> zero.
    ink = grey.point(lambda v: 255 - v)
    # Clamp to whatever transparency the source already had, so the cut-out
    # background never picks up alpha from the luminance pass.
    alpha = ImageChops.darker(ink, rgba.getchannel("A"))
    white = Image.new("RGBA", rgba.size, (255, 255, 255, 0))
    white.putalpha(alpha)
    return white


def load_doodles() -> list[Image.Image]:
    files = sorted(SRC.glob("*.png"))
    if not files:
        raise SystemExit(f"no PNGs found in {SRC}")
    out = []
    for f in files:
        img = to_light_lines(Image.open(f))
        scale = BASE / max(img.size)
        img = img.resize(
            (max(1, round(img.width * scale)), max(1, round(img.height * scale))),
            Image.LANCZOS,
        )
        # Thicken the linework a touch. These are thin pen strokes drawn for
        # print; downscaled and then laid over a dark page at a few percent
        # opacity they all but vanish, so the alpha gets one dilation pass to
        # give them enough body to read as drawings.
        img.putalpha(img.getchannel("A").filter(ImageFilter.MaxFilter(3)))
        out.append(img)
        print(f"  {f.name:16s} -> {img.width}x{img.height}")
    return out


def prepare(src: Image.Image) -> tuple[Image.Image, float]:
    """Rotate and scale one doodle, cropped tight, with its bounding radius.

    Cropping to the alpha bounding box matters: rotating with expand=True
    leaves wide transparent margins, so the image's centre and its *drawing's*
    centre stop agreeing, and a radius taken from the canvas is measuring
    empty space. Cropping first makes both exact.
    """
    img = src.rotate(rng.uniform(0, 360), expand=True, resample=Image.BICUBIC)
    bbox = img.getchannel("A").getbbox()
    if bbox:
        img = img.crop(bbox)
    scale = rng.uniform(0.8, 1.15)
    img = img.resize(
        (max(1, round(img.width * scale)), max(1, round(img.height * scale))),
        Image.LANCZOS,
    )
    # Circumscribing radius of the tight box. Conservative for a long shape
    # like the bacon, which is the price of never overlapping.
    return img, (img.width**2 + img.height**2) ** 0.5 / 2


def main():
    print(f"source: {SRC}")
    doodles = load_doodles()

    tile = Image.new("RGBA", (TILE, TILE), (0, 0, 0, 0))
    placed: list[tuple[float, float, float]] = []  # x, y, radius

    def fits(x: float, y: float, r: float) -> bool:
        """No overlap with anything already down, measured on the torus so a
        doodle near an edge is also checked against the far side."""
        for px, py, pr in placed:
            dx = min(abs(x - px), TILE - abs(x - px))
            dy = min(abs(y - py), TILE - abs(y - py))
            if (dx * dx + dy * dy) ** 0.5 < (r + pr) + GAP:
                return False
        return True

    def put(img: Image.Image, x: float, y: float) -> None:
        # Paste at every wrapped offset; anything over an edge comes back on
        # the far side, which is what makes the tile repeat cleanly. Pillow's
        # alpha_composite needs a non-negative box and these offsets are often
        # negative, so each paste goes through a full-size scratch layer.
        for dx in (-TILE, 0, TILE):
            for dy in (-TILE, 0, TILE):
                left, top = round(x - img.width / 2 + dx), round(y - img.height / 2 + dy)
                if left > TILE or top > TILE or left + img.width < 0 or top + img.height < 0:
                    continue
                layer = Image.new("RGBA", (TILE, TILE), (0, 0, 0, 0))
                layer.paste(img, (left, top), img)
                tile.alpha_composite(layer)

    # Dart-throwing, and a doodle that cannot find a clear spot is SKIPPED
    # rather than dropped on top of its neighbour. The previous version placed
    # it anyway once it ran out of attempts, which is exactly how two cheese
    # wedges ended up on top of each other. Filling stops when the tile has
    # refused enough candidates in a row to call it full.
    order = list(doodles)
    rng.shuffle(order)  # every drawing gets its turn before any repeats
    index = 0
    misses = 0
    skipped = 0

    while misses < GIVE_UP and len(placed) < MAX_DOODLES:
        img, r = prepare(order[index % len(order)])
        spot = None
        for _ in range(ATTEMPTS):
            x, y = rng.uniform(0, TILE), rng.uniform(0, TILE)
            if fits(x, y, r):
                spot = (x, y)
                break
        if spot is None:
            misses += 1
            skipped += 1
            index += 1
            continue
        placed.append((spot[0], spot[1], r))
        put(img, *spot)
        misses = 0
        index += 1

    count = len(placed)
    print(f"  placed {count}, skipped {skipped} that could not fit without overlapping")

    OUT.parent.mkdir(parents=True, exist_ok=True)
    tile.save(OUT, "WEBP", quality=74, method=6, lossless=False)
    print(f"wrote {OUT}, {count} doodles, {TILE}x{TILE}, {OUT.stat().st_size / 1024:.0f} KB")


if __name__ == "__main__":
    main()
