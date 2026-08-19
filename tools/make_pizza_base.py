"""Composite the Build Your Own pizza onto a photograph of a wooden peel.

A bare pizza render on a dark card reads as a missing image rather than a
product. Every photographed item on the menu is food sitting on something, so
this puts the pizza on a real wooden pizza peel, shot on a white background.

The peel is a supplied *source photo*, not something generated. An earlier
version drew a board procedurally; a real photograph is more convincing and is
what was asked for. Like the other source assets (the 3D model, the texture
maps, the doodle drawings), the photo is **not committed** to the repo, only
the derived web image is. Pass its path on the command line.

What the compositor does, and why:

* **Silhouette by warmth, filled per row.** Wood is warm (R noticeably above B)
  where the white-ish background is not, so a simple R-minus-B threshold picks
  out the board. Specular highlights on the wood are near-neutral and would be
  punched out, so each row is filled between its extremes, giving a solid board
  shape that keeps its highlights.
* **Re-whitened background.** The photo's background is an uneven light grey.
  Compositing the board onto pure white, with one soft drop shadow, gives a
  clean product shot instead of a grey rectangle on the dark card.
* **Pizza on the flat, not the handle.** Placement is a fraction of the image
  size, taken from where the peel's flat surface sits in the source frame, so a
  re-export at another resolution still lands correctly.
* **Angled, and framed on the pizza.** The board is turned a little, not a flat
  quarter-turn, and the frame is cropped in on the pizza so it fills the card
  the way the photographed pizzas do, spilling a touch past the edges. The
  board shows angled at the corners. The pizza is composited as its own layer
  so it can be found again after the rotation and the crop centred on it.

Usage:
    python tools/make_pizza_base.py <board_photo.png> [out.webp]
"""

from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

REPO = Path(__file__).resolve().parent.parent
ASSETS = REPO / "frontend" / "public" / "assets"
#: The transparent pizza render the peel gets dressed with. Read only: the
#: builder composites toppings onto this same file and needs its alpha.
PIZZA_SRC = ASSETS / "pizza-base.png"
DEFAULT_OUT = ASSETS / "build-your-own.webp"

#: The exported web image, 4:3 to match the menu card. ~2x its widest render.
OUT_W, OUT_H = 1000, 750

#: Pizza placement on the board, as fractions of the source photo: where the
#: peel's flat surface sits in the supplied frame, and how wide the pizza is.
PIZZA_CX = 0.505
PIZZA_CY = 0.34
PIZZA_DIAMETER = 0.60  # of the image width

#: Turn of the board, degrees counter-clockwise, and how much of the cropped
#: frame's width the pizza fills. Under 1, so the pizza spills slightly past
#: the top and bottom edges the way the photographed pizzas do.
BOARD_ANGLE = 20
PIZZA_FILL = 0.88

#: Warm-minus-cool cutoff that separates wood from the grey background.
WARM_CUTOFF = 18


def board_silhouette(rgb: np.ndarray) -> np.ndarray:
    """A solid mask of the board, highlights included."""
    warm = (rgb[:, :, 0].astype(int) - rgb[:, :, 2].astype(int)) > WARM_CUTOFF
    solid = np.zeros(warm.shape, bool)
    for y in range(warm.shape[0]):
        cols = np.where(warm[y])[0]
        if len(cols):
            solid[y, cols.min() : cols.max() + 1] = True
    return solid


def build(board_path: Path, out_path: Path) -> None:
    board = Image.open(board_path).convert("RGB")
    w, h = board.size
    mask = Image.fromarray((board_silhouette(np.asarray(board)) * 255).astype(np.uint8), "L")

    # White ground, a soft shadow under the board, then the board itself.
    board_canvas = Image.new("RGB", (w, h), (255, 255, 255))
    shadow = mask.filter(ImageFilter.GaussianBlur(w * 0.02)).point(lambda v: int(v * 0.28))
    board_canvas.paste(Image.new("RGB", (w, h), (60, 45, 30)), (0, round(h * 0.01)), shadow)
    board_canvas.paste(board, (0, 0), mask)

    # The pizza on its own layer, so it can be located after the rotation.
    diam = round(w * PIZZA_DIAMETER)
    pizza = Image.open(PIZZA_SRC).convert("RGBA").resize((diam, diam), Image.LANCZOS)
    cx, cy = round(w * PIZZA_CX), round(h * PIZZA_CY)
    pizza_layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    pizza_layer.paste(pizza, (cx - diam // 2, cy - diam // 2), pizza)

    # Turn board and pizza together, then lay the pizza back over the board.
    rot_board = board_canvas.rotate(
        BOARD_ANGLE, expand=True, fillcolor=(255, 255, 255), resample=Image.BICUBIC
    )
    rot_pizza = pizza_layer.rotate(BOARD_ANGLE, expand=True, resample=Image.BICUBIC)
    scene = rot_board.convert("RGBA")
    scene.alpha_composite(rot_pizza)
    scene = scene.convert("RGB")

    # Crop a 4:3 window centred on the pizza, sized so it fills PIZZA_FILL of the
    # width. Padded onto white so a crop past the edge stays white, not clipped.
    bx0, by0, bx1, by1 = rot_pizza.getchannel("A").getbbox()
    px, py = (bx0 + bx1) / 2, (by0 + by1) / 2
    pd = max(bx1 - bx0, by1 - by0)
    crop_w = pd / PIZZA_FILL
    crop_h = crop_w * OUT_H / OUT_W
    window = Image.new("RGB", (round(crop_w), round(crop_h)), (255, 255, 255))
    window.paste(scene, (round(crop_w / 2 - px), round(crop_h / 2 - py)))
    final = window.resize((OUT_W, OUT_H), Image.LANCZOS)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    final.save(out_path, "WEBP", quality=80, method=6)
    kb = out_path.stat().st_size / 1024
    try:
        shown: Path | str = out_path.resolve().relative_to(REPO)
    except ValueError:
        shown = out_path.resolve()
    print(f"wrote {shown}  {final.size[0]}x{final.size[1]}  {kb:.0f} kB")


def main() -> None:
    if len(sys.argv) < 2:
        raise SystemExit("usage: python tools/make_pizza_base.py <board_photo.png> [out.webp]")
    board_path = Path(sys.argv[1])
    out_path = Path(sys.argv[2]) if len(sys.argv) > 2 else DEFAULT_OUT
    if not board_path.exists():
        raise SystemExit(f"board photo not found: {board_path}")
    if board_path.resolve() == PIZZA_SRC.resolve():
        raise SystemExit("that is the pizza render, not a board photo")
    build(board_path, out_path)


if __name__ == "__main__":
    main()
