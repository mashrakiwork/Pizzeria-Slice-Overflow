import type { ReactElement } from 'react'
import type { SpriteKey } from '../lib/toppingVisuals'

// Each sprite is a 40x40 SVG built from layered shapes (no <defs>, so many
// instances can render without id collisions). A drop-shadow is applied by the
// parent to seat the topping on the cheese.

function Pepperoni() {
  return (
    <>
      <circle cx="20" cy="20" r="18" fill="#a82722" />
      <circle cx="19" cy="18" r="16" fill="#cf3d2e" />
      <circle cx="17" cy="15" r="12" fill="#e0523f" />
      <circle cx="13" cy="14" r="2.1" fill="#9c231f" />
      <circle cx="26" cy="16" r="1.8" fill="#9c231f" />
      <circle cx="24" cy="27" r="2.2" fill="#9c231f" />
      <circle cx="14" cy="25" r="1.7" fill="#9c231f" />
      <circle cx="20" cy="21" r="1.6" fill="#9c231f" />
    </>
  )
}

function Mushroom() {
  return (
    <>
      <path d="M9 21 Q9 9 20 9 Q31 9 31 21 Z" fill="#c9ad82" />
      <path d="M9 21 Q9 10 20 9.4 Q16 14 15.5 21 Z" fill="#d8c19c" />
      <rect x="16.5" y="20" width="7" height="10" rx="2.4" fill="#eadfc7" />
      <path d="M12 20.5 H28" stroke="#a98d63" strokeWidth="1" opacity="0.5" />
      <path d="M16 15 Q20 12 24 15" stroke="#a98d63" strokeWidth="0.8" fill="none" opacity="0.4" />
    </>
  )
}

function Onion() {
  return (
    <>
      <ellipse cx="20" cy="20" rx="16" ry="6.5" fill="none" stroke="#9c3f6a" strokeWidth="2.6" />
      <ellipse cx="20" cy="20" rx="11" ry="4.2" fill="none" stroke="#bb5e88" strokeWidth="2.2" />
      <ellipse cx="20" cy="20" rx="6" ry="2.2" fill="none" stroke="#d783a8" strokeWidth="1.8" />
    </>
  )
}

function Olive() {
  return (
    <>
      <circle cx="20" cy="20" r="11" fill="#241d1a" />
      <circle cx="20" cy="20" r="10" fill="#3a2f29" />
      <circle cx="20" cy="20" r="4.5" fill="#5a4a41" />
      <circle cx="17" cy="16" r="2" fill="#6f5d52" opacity="0.7" />
    </>
  )
}

function Tomato() {
  return (
    <>
      <circle cx="20" cy="21" r="13" fill="#c62f27" />
      <circle cx="20" cy="20" r="12" fill="#e23b2e" />
      <path d="M15 11 l5 3 l5 -3 l-2 4 h-6 Z" fill="#4f9e3f" />
      <ellipse cx="15" cy="16" rx="3" ry="2" fill="#ff8a72" opacity="0.7" />
    </>
  )
}

function Pepper() {
  return (
    <>
      <path d="M10 14 Q26 8 30 22 Q30 26 26 25 Q26 14 12 18 Q9 18 10 14 Z" fill="#3f8f3a" />
      <path d="M12 15 Q24 11 27 21" stroke="#63b657" strokeWidth="1.6" fill="none" />
    </>
  )
}

function Jalapeno() {
  return (
    <>
      <circle cx="20" cy="20" r="10" fill="#3f8f3a" />
      <circle cx="20" cy="20" r="7.5" fill="#5aa74a" />
      <circle cx="20" cy="20" r="4.5" fill="#c7dca0" />
      <circle cx="18" cy="19" r="0.9" fill="#efe6bf" />
      <circle cx="22" cy="21" r="0.9" fill="#efe6bf" />
      <circle cx="20" cy="22.5" r="0.9" fill="#efe6bf" />
    </>
  )
}

function Corn() {
  const kernels = [
    [14, 16], [19, 14], [24, 16], [16, 20], [21, 19], [26, 21], [18, 25], [23, 25],
  ]
  return (
    <>
      {kernels.map(([x, y], i) => (
        <rect key={i} x={x} y={y} width="4" height="3.4" rx="1.6" fill={i % 2 ? '#f2b622' : '#facb3e'} />
      ))}
    </>
  )
}

function Spinach() {
  return (
    <>
      <path d="M20 8 Q31 15 20 32 Q9 15 20 8 Z" fill="#2f7d34" />
      <path d="M20 9 Q28 15 20 30" stroke="#4c9e46" strokeWidth="1.2" fill="none" />
      <path d="M20 14 l-4 3 M20 18 l4 3 M20 22 l-3 3" stroke="#4c9e46" strokeWidth="0.8" />
    </>
  )
}

function Pineapple() {
  return (
    <>
      <circle cx="20" cy="21" r="11" fill="#f2b81e" />
      <circle cx="20" cy="21" r="10" fill="#facb3e" />
      <path
        d="M20 12 L28 21 L20 30 L12 21 Z"
        fill="none"
        stroke="#e0a012"
        strokeWidth="1"
        opacity="0.6"
      />
      <path d="M13 21 H27 M20 13 V29" stroke="#e0a012" strokeWidth="0.8" opacity="0.5" />
      <path d="M17 9 Q20 4 23 9 Q20 7 17 9 Z" fill="#4f9e3f" />
      <path d="M15 10 Q20 6 25 10" stroke="#3f8f3a" strokeWidth="1.4" fill="none" />
    </>
  )
}

function Chicken() {
  return (
    <>
      <path d="M12 16 Q20 10 28 15 Q31 22 25 27 Q16 30 12 24 Q10 19 12 16 Z" fill="#c08a4e" />
      <path d="M14 18 Q20 14 26 18" stroke="#8a5f32" strokeWidth="1" fill="none" opacity="0.6" />
      <path d="M14 23 Q21 20 27 23" stroke="#8a5f32" strokeWidth="1" fill="none" opacity="0.6" />
    </>
  )
}

function Ham() {
  return (
    <>
      <path d="M11 15 Q20 11 29 15 Q31 22 26 27 Q16 29 12 23 Q10 18 11 15 Z" fill="#e29aa2" />
      <path d="M15 15 Q20 13 25 15" stroke="#f4c3c8" strokeWidth="2" fill="none" opacity="0.7" />
    </>
  )
}

function Bacon() {
  return (
    <>
      <path d="M8 16 Q14 12 20 16 T32 16 L32 24 Q26 20 20 24 T8 24 Z" fill="#a13b2c" />
      <path d="M8 18.5 Q14 14.5 20 18.5 T32 18.5" stroke="#e9b7a2" strokeWidth="2" fill="none" />
      <path d="M8 22 Q14 18 20 22 T32 22" stroke="#e9b7a2" strokeWidth="1.4" fill="none" opacity="0.7" />
    </>
  )
}

function Cheese() {
  return (
    <>
      <path d="M13 15 Q20 12 26 16 Q29 22 24 26 Q16 28 13 22 Q11 17 13 15 Z" fill="#f0dda0" />
      <path d="M15 16 Q20 14 24 17" stroke="#e6cd82" strokeWidth="1.4" fill="none" opacity="0.7" />
    </>
  )
}

function Sauce() {
  return (
    <path
      d="M8 24 Q14 12 20 22 T32 16"
      stroke="#7a4a1f"
      strokeWidth="3.2"
      fill="none"
      strokeLinecap="round"
    />
  )
}

// Studio cutouts, keyed off the source photos. `scale` is each cutout's longest
// edge over the largest topping's (the bacon strip, 348px), so a corn kernel
// doesn't render as big as a spinach leaf. Sizes are comparable because every
// sheet was shot at the same framing, eyeball rather than gospel.
const PHOTOS: Partial<Record<SpriteKey, { src: string; scale: number }>> = {
  bacon: { src: '/assets/toppings/bacon.png', scale: 1 },
  chicken: { src: '/assets/toppings/chicken.png', scale: 0.84 },
  ham: { src: '/assets/toppings/ham.png', scale: 0.81 },
  pepperoni: { src: '/assets/toppings/pepperoni.png', scale: 0.46 },
  salami: { src: '/assets/toppings/salami.png', scale: 0.45 },
  pepper: { src: '/assets/toppings/pepper.png', scale: 0.61 },
  olive: { src: '/assets/toppings/olive.png', scale: 0.39 },
  tomato: { src: '/assets/toppings/tomato.png', scale: 0.55 },
  jalapeno: { src: '/assets/toppings/jalapeno.png', scale: 0.52 },
  mushroom: { src: '/assets/toppings/mushroom.png', scale: 0.53 },
  onion: { src: '/assets/toppings/onion.png', scale: 0.5 },
  spinach: { src: '/assets/toppings/spinach.png', scale: 0.68 },
  corn: { src: '/assets/toppings/corn.png', scale: 0.31 },
  mozzarella: { src: '/assets/toppings/mozzarella.png', scale: 0.52 },
  feta: { src: '/assets/toppings/feta.png', scale: 0.47 },
  gorgonzola: { src: '/assets/toppings/gorgonzola.png', scale: 0.46 },
  parmesan: { src: '/assets/toppings/parmesan.png', scale: 0.58 },
  bbq: { src: '/assets/toppings/bbq.png', scale: 0.74 },
  garlic: { src: '/assets/toppings/garlic.png', scale: 0.76 },
}

// Drawn fallbacks. Every key needs one so a missing/blocked image still renders
// something recognisable rather than a broken-image box.
const SPRITES: Record<SpriteKey, () => ReactElement> = {
  pepperoni: Pepperoni,
  salami: Pepperoni,
  ham: Ham,
  bacon: Bacon,
  chicken: Chicken,
  mushroom: Mushroom,
  onion: Onion,
  pepper: Pepper,
  olive: Olive,
  tomato: Tomato,
  jalapeno: Jalapeno,
  corn: Corn,
  spinach: Spinach,
  pineapple: Pineapple,
  mozzarella: Cheese,
  feta: Cheese,
  gorgonzola: Cheese,
  parmesan: Cheese,
  bbq: Sauce,
  garlic: Sauce,
  cheese: Cheese,
  sauce: Sauce,
}

export default function ToppingSprite({
  sprite,
  size = 34,
  uniform = false,
  unit = 'px',
}: {
  sprite: SpriteKey
  size?: number
  // Picker lists want every icon the same size. The pizza wants real proportions.
  uniform?: boolean
  /**
   * The unit `size` is measured in.
   *
   * `%` makes the sprite a fraction of whatever box contains it, which is how
   * the pizza sizes its toppings: the pizza is drawn at very different widths
   * on a phone and on a desktop, and a topping has to stay in proportion to
   * the pie rather than being a fixed number of pixels. Doing that in CSS
   * rather than by measuring the element in JavaScript means it is correct on
   * the first paint and during any resize, with nothing to observe.
   */
  unit?: 'px' | '%'
}) {
  const photo = PHOTOS[sprite]
  // SVG sprites have no per-topping scale, so they take `size` as given.
  const box = uniform || !photo ? size : size * photo.scale
  const length = `${box}${unit}`
  const shadow = 'drop-shadow(0 2px 2px rgba(0,0,0,0.45))'

  if (photo) {
    return (
      <img
        src={photo.src}
        alt=""
        loading="lazy"
        className="max-w-none object-contain"
        // A percentage height would resolve against the parent rather than
        // the image, so squareness comes from the aspect ratio instead.
        style={{ width: length, aspectRatio: '1 / 1', height: 'auto', filter: shadow }}
      />
    )
  }

  const Shape = SPRITES[sprite]
  return (
    <svg
      viewBox="0 0 40 40"
      style={{ width: length, aspectRatio: '1 / 1', height: 'auto', filter: shadow }}
    >
      <Shape />
    </svg>
  )
}
