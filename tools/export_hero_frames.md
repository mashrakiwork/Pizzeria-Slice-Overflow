# Exporting the hero as an image sequence

The hero renders live in WebGL. An alternative is to pre-render the animation
to a sprite sequence and scrub through images on scroll, no three.js, no GPU,
byte-identical on every device.

That path is not currently taken (see the trade-off below), but the ability to
take it is kept here rather than being a rewrite, because the scene already
exposes a frame-accurate render hook in dev.

## Rendering the frames

`PizzaScene` publishes `window.__hero.draw(progress, time)` when
`import.meta.env.DEV` is set. It poses and paints one frame synchronously, so
any frame of the animation can be captured on demand. With the dev server
running and the home page open on a desktop-width window, paste this into the
browser console:

```js
const frames = 48
const out = []
for (let i = 0. I < frames. I++) {
  window.__hero.draw(i / (frames - 1), 0)
  out.push(document.querySelector('main canvas').toDataURL('image/webp', 0.85))
}
// Then download `out` as files, or POST it to a local sink.
copy(JSON.stringify(out.length))
```

`preserveDrawingBuffer` is already enabled in dev, which is what makes
`toDataURL` return the frame that was just drawn rather than a blank buffer.

## Why the live scene is still the one that ships

| | Live WebGL (current) | Pre-rendered sequence |
|---|---|---|
| Transfer | 153 kB JS + 520 kB assets, lazily | ~1.8 MB for 48 frames at one width |
| Resolution | Renders at the device's own DPI | Fixed. Needs a second set for 2x |
| Pointer parallax, idle drift | Yes | No |
| Responsive to container size | Yes | Letterboxed or cropped |
| Identical on every device | No, driver differences | Yes |
| Needs WebGL | Yes (falls back to a still) | No |

The sequence is roughly 2.7x the bytes for a version that cannot be
interacted with, so the live scene wins on both counts that matter here.

It is worth recording *why* the sequence was considered: the scene appeared to
have a visible rectangular boundary, "the render window". That turned out to be
the contact-shadow plane being clipped by the canvas edge, measured alpha 55
at the bottom edge where it should have been 0, which is a property of the
render, not of WebGL. A pre-rendered sequence would have baked in exactly the
same edge. It is fixed in the scene instead.
