"""Compress the supplied pizza texture maps for the web.

The source pack ships 1024px JPEGs straight out of 3ds Max. We only need the
albedo and the normal map: two sizes each, so a phone can pull a quarter of the
pixels a desktop does. A roughness map is derived from the height map, the
crust and the pepperoni edges are matte, the melted cheese is glossy, which is
what stops the whole thing looking like plastic under a studio light.
"""

import pathlib
import sys

from PIL import Image, ImageFilter

if len(sys.argv) < 2:
    raise SystemExit(
        "usage: python tools/pack_textures.py <folder-of-source-maps>
"
        "The source maps are third-party assets and are not kept in this repo, "
        "only the compressed versions built from them."
    )
SRC = pathlib.Path(sys.argv[1])
OUT = pathlib.Path(__file__).resolve().parents[1] / "frontend/public/textures"
OUT.mkdir(parents=True, exist_ok=True)

ALBEDO = SRC / "Wood Centerpiece with Sousages Pizza-012.jpg"
HEIGHT = SRC / "Wood Centerpiece with Sousages Pizza-013.jpg"
NORMAL = SRC / "Wood Centerpiece with Sousages Pizza-014.jpg"

def save(img, stem, quality, sizes):
    """sizes maps a filename suffix to a pixel size."""
    for suffix, size in sizes.items():
        out = OUT / f"{stem}{suffix}.webp"
        img.resize((size, size), Image.LANCZOS).save(out, "WEBP", quality=quality, method=6)
        print(f"  {out.name:28s} {out.stat().st_size / 1024:6.0f} KB")


def main():
    print("albedo:")
    albedo = Image.open(ALBEDO).convert("RGB")
    # Only the albedo justifies two sizes: it is the map you actually read as
    # "that is a pepperoni pizza", so a phone can drop to 512 and lose nothing.
    save(albedo, "pizza-albedo", 82, {"": 1024, "-sm": 512})

    print("normal:")
    # Normal maps carry direction, not colour, so lossy artefacts show up as
    # lighting wobble. Worth a few more KB.
    normal = Image.open(NORMAL).convert("RGB")
    # 512 is plenty of relief at the size this ever renders, and it halves the
    # single heaviest file in the pack.
    save(normal, "pizza-normal", 88, {"": 512})

    print("roughness (derived from the height map):")
    height = Image.open(HEIGHT).convert("L")
    # High points (cheese, pepperoni tops) catch the light; the recesses and the
    # crust stay matte. Softened so it reads as sheen rather than speckle.
    rough = height.point(lambda v: int(255 - (v * 0.55)))
    rough = rough.filter(ImageFilter.GaussianBlur(1.2))
    save(rough.convert("RGB"), "pizza-rough", 70, {"": 512})


if __name__ == "__main__":
    main()
