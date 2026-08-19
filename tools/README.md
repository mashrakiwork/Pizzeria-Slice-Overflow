# Asset pipeline

The 3D hero renders a real pizza model rather than a stylised stand-in. These
two scripts turn the raw DCC exports into the web assets committed under
`frontend/public/`, so the conversion is reproducible rather than a one-off.

| Script | In | Out |
|---|---|---|
| `obj_to_glb.py` | 3ds Max OBJ export (44k tris: board + pizza + feet) | `models/pizza.glb` (11k tris, pizza only) |
| `pack_textures.py` | 1024px JPEG maps | `textures/pizza-*.webp` |
| `make_pattern.py` | hand-drawn ink PNGs | `patterns/pizza-doodles.webp` |
| `make_pizza_base.py` | a wooden-peel photo + `assets/pizza-base.png` | `assets/build-your-own.webp` |
| `audit_menu.py` | `backend/app/seed.py` | a report, nothing written |

`make_pattern.py` composites the hand-drawn doodles into the seamless tile used
as the page background. It does two things that are easy to get wrong:

- **Seamlessness.** Every doodle is pasted again at each wrapped offset, so
  anything crossing an edge reappears on the opposite one and the tile repeats
  with no visible grid.
- **Polarity.** The drawings are black ink on white, meant for a light page. On
  a near-black page they cannot simply be tinted, the white fill would become a
  solid blob and swallow the linework. Each pixel's *luminance* becomes its
  alpha instead, so ink turns into a light stroke, the fill drops out entirely,
  and the pencil shading survives as partial alpha. The alpha then gets one
  dilation pass, because thin pen strokes drawn for print all but vanish at a
  few percent opacity over a dark page.

Pass the source folder as the first argument. It defaults to the one the
drawings were originally read from.

See [`export_hero_frames.md`](export_hero_frames.md) for how to render the 3D
hero out as an image sequence, and why the live scene ships instead.

`obj_to_glb.py` splits the source into connected components and keeps only the
one sitting highest off the board, the pizza. The wooden board and its four
feet are discarded, which is most of the triangle budget.

`pack_textures.py` emits albedo at two sizes (phones take the 512), a 512
normal, and a roughness map derived from the supplied height map.

Run them only when the source art changes:

```bash
python tools/obj_to_glb.py frontend/public/models/pizza.glb
python tools/pack_textures.py
python tools/make_pattern.py
python tools/make_pizza_base.py path/to/pizza_board.png
```

Most take their source paths from constants at the top of the file;
`make_pizza_base.py` takes the board photo as an argument.

`make_pizza_base.py` composites the Build Your Own pizza onto a photograph of a
wooden pizza peel, because a bare render floating on a dark card reads as a
missing image next to the photographed items. The peel photo is a source asset
and is not committed (see below), so its path is passed on the command line.

Two things it deliberately does not do:

- **It does not touch `pizza-base.png`.** That transparent render has to keep
  its alpha, because the pizza builder composites toppings onto the same file
  (`components/PizzaCanvas.tsx`). The script refuses to run if that render is
  passed as the board photo.
- **It does not keep the photo's grey background.** The board is masked off its
  backdrop onto pure white with a soft shadow, so the card shows a clean
  product shot rather than a grey rectangle.

## Licensing

The source pizza model, its texture maps, and the doodle drawings are
third-party assets and are **not** committed to this repository, only the
derived, resized web versions are. Check the terms of wherever each came from
before redistributing.
