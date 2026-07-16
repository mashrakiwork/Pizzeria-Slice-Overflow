// Placement + scatter helpers for rendering toppings onto the pizza.

export type Placement = 'whole' | 'left' | 'right' | 'tl' | 'tr' | 'bl' | 'br'

export const PLACEMENTS: { key: Placement; label: string }[] = [
  { key: 'whole', label: 'Whole' },
  { key: 'left', label: 'Left ½' },
  { key: 'right', label: 'Right ½' },
  { key: 'tl', label: 'Top-left ¼' },
  { key: 'tr', label: 'Top-right ¼' },
  { key: 'bl', label: 'Bottom-left ¼' },
  { key: 'br', label: 'Bottom-right ¼' },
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

// How many pieces of a topping to render for each region size.
export function pieceCount(region: Placement): number {
  if (region === 'whole') return 9
  if (region === 'left' || region === 'right') return 6
  return 4
}

// Golden-angle scatter across the cheese disk, filtered to the chosen region and
// seeded by topping id so a topping's pieces are stable.
export function scatterInRegion(seed: number, region: Placement, count: number): Pos[] {
  const R = 33
  const golden = 2.399963
  const out: Pos[] = []
  let k = 0
  while (out.length < count && k < count * 12) {
    const idx = k + (seed % 7)
    const r = R * Math.sqrt((idx + 0.5) / (count * 2.6))
    const theta = idx * golden + seed * 0.9
    const top = 50 + r * Math.sin(theta)
    const left = 50 + r * Math.cos(theta)
    if (inRegion(region, top, left)) out.push({ top, left })
    k++
  }
  return out
}

export type SpriteKey =
  | 'pepperoni'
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
  | 'cheese'
  | 'sauce'

export function spriteFor(name: string): SpriteKey {
  const map: Record<string, SpriteKey> = {
    Pepperoni: 'pepperoni',
    Salami: 'pepperoni',
    Ham: 'ham',
    Bacon: 'bacon',
    'Grilled Chicken': 'chicken',
    Mushrooms: 'mushroom',
    Onions: 'onion',
    'Bell Peppers': 'pepper',
    'Black Olives': 'olive',
    'Cherry Tomatoes': 'tomato',
    Jalapeños: 'jalapeno',
    'Sweet Corn': 'corn',
    Spinach: 'spinach',
    'Extra Mozzarella': 'cheese',
    Parmesan: 'cheese',
    Feta: 'cheese',
    Gorgonzola: 'cheese',
    'BBQ Sauce': 'sauce',
    'Garlic Sauce': 'sauce',
  }
  return map[name] ?? 'pepperoni'
}
