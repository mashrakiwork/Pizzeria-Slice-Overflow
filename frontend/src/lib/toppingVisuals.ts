// Placement + scatter helpers for rendering toppings onto the pizza.

export type Placement = 'whole' | 'left' | 'right' | 'tl' | 'tr' | 'bl' | 'br'

// Labels are translation keys. The glyph carries the meaning, the tooltip
// spells it out, and the tooltip has to be readable in either language.
export const PLACEMENTS: { key: Placement; label: string }[] = [
  { key: 'whole', label: 'builder.placeWhole' },
  { key: 'left', label: 'builder.placeLeft' },
  { key: 'right', label: 'builder.placeRight' },
  { key: 'tl', label: 'builder.placeTopLeft' },
  { key: 'tr', label: 'builder.placeTopRight' },
  { key: 'bl', label: 'builder.placeBottomLeft' },
  { key: 'br', label: 'builder.placeBottomRight' },
]

export interface Pos {
  top: number
  left: number
}

function inRegion(region: Placement, top: number, left: number): boolean {
  switch (region) {
    case 'whole':
      return true
    case 'left':
      return left < 50
    case 'right':
      return left >= 50
    case 'tl':
      return top < 50 && left < 50
    case 'tr':
      return top < 50 && left >= 50
    case 'bl':
      return top >= 50 && left < 50
    case 'br':
      return top >= 50 && left >= 50
  }
}

// How many pieces of a topping to render for each region size. Counts are high
// enough that a half/quarter visibly fills its side rather than reading as a
// few pieces near the middle.
export function pieceCount(region: Placement): number {
  if (region === 'whole') return 12
  if (region === 'left' || region === 'right') return 8
  return 5
}

// Radius (in % of the canvas) of the cheese disk. Pieces are centred within
// this, leaving the crust ring clear even after a sprite's own half-width.
const CHEESE_R = 31
const GOLDEN = Math.PI * (3 - Math.sqrt(5))

// A sunflower of points filling the cheese disk, ordered centre -> rim.
function diskPoints(n: number): Pos[] {
  const pts: Pos[] = []
  for (let i = 0; i < n; i++) {
    const r = CHEESE_R * Math.sqrt((i + 0.5) / n)
    const a = i * GOLDEN
    pts.push({ top: 50 + r * Math.sin(a), left: 50 + r * Math.cos(a) })
  }
  return pts
}

export interface ToppingLayout {
  id: number
  name: string
  /** Identity, for picking artwork. Never the display name. */
  slug: string
  positions: Pos[]
}

// Lay out every selected topping at once. All toppings draw from ONE shared pool
// of disk points, each point claimed at most once, so pieces from different
// toppings never stack.
//
// Within a topping's region we pick pieces by FARTHEST-POINT SAMPLING: seed at
// the region's outer edge, then repeatedly add whichever candidate is farthest
// from everything picked so far. That drives pieces to the top, middle, bottom
// and edges of the region evenly, instead of clumping in one arc the way plain
// radius/index sampling does.
export function layoutToppings(
  toppings: { id: number; name: string; slug: string; placement: Placement }[],
): ToppingLayout[] {
  const pool = diskPoints(120)
  const used = new Array(pool.length).fill(false)
  const dist2 = (a: number, b: number) =>
    (pool[a].top - pool[b].top) ** 2 + (pool[a].left - pool[b].left) ** 2

  return toppings.map((t) => {
    const count = pieceCount(t.placement)
    const avail: number[] = []
    for (let i = 0; i < pool.length; i++) {
      if (!used[i] && inRegion(t.placement, pool[i].top, pool[i].left)) avail.push(i)
    }

    const picks: number[] = []
    if (avail.length <= count) {
      picks.push(...avail)
    } else {
      // Seed at the point farthest from centre so we anchor the region's rim.
      let seed = avail[0]
      let seedR = -1
      for (const i of avail) {
        const r = (pool[i].top - 50) ** 2 + (pool[i].left - 50) ** 2
        if (r > seedR) [seedR, seed] = [r, i]
      }
      picks.push(seed)
      while (picks.length < count) {
        let cand = -1
        let candScore = -1
        for (const i of avail) {
          if (picks.includes(i)) continue
          let nearest = Infinity
          for (const p of picks) nearest = Math.min(nearest, dist2(i, p))
          if (nearest > candScore) [candScore, cand] = [nearest, i]
        }
        if (cand < 0) break
        picks.push(cand)
      }
    }

    const positions: Pos[] = []
    for (const i of picks) {
      used[i] = true
      positions.push(pool[i])
    }
    return { id: t.id, name: t.name, slug: t.slug, positions }
  })
}

export type SpriteKey =
  | 'pepperoni'
  | 'salami'
  | 'ham'
  | 'bacon'
  | 'chicken'
  | 'mushroom'
  | 'onion'
  | 'pepper'
  | 'olive'
  | 'tomato'
  | 'jalapeno'
  | 'corn'
  | 'spinach'
  | 'pineapple'
  | 'mozzarella'
  | 'feta'
  | 'gorgonzola'
  | 'parmesan'
  | 'bbq'
  | 'garlic'
  | 'cheese'
  | 'sauce'

/**
 * The artwork for a topping, keyed on its slug.
 *
 * Slug, not display name. Keying this on the name worked only while the menu
 * was English: served in Hebrew every lookup missed, fell through to the
 * default, and the pizza rendered as a plate of identical cheese blobs. A
 * topping's identity and the text shown for it are different things, and only
 * one of them is safe to build behaviour on.
 */
const SPRITES: Record<string, SpriteKey> = {
  pepperoni: 'pepperoni',
  salami: 'salami',
  ham: 'ham',
  bacon: 'bacon',
  'grilled-chicken': 'chicken',
  mushrooms: 'mushroom',
  onions: 'onion',
  'bell-peppers': 'pepper',
  'black-olives': 'olive',
  'cherry-tomatoes': 'tomato',
  jalapenos: 'jalapeno',
  'sweet-corn': 'corn',
  'fresh-basil': 'spinach',
  'extra-mozzarella': 'mozzarella',
  parmesan: 'parmesan',
  feta: 'feta',
  gorgonzola: 'gorgonzola',
  'bbq-sauce': 'bbq',
  'garlic-sauce': 'garlic',
}

export function spriteFor(slug: string): SpriteKey {
  return SPRITES[slug] ?? 'cheese'
}
