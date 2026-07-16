// Maps topping names to an emoji used to render them onto the pizza, plus a
// deterministic scatter so each topping always lands in the same spots.

const EMOJI: Record<string, string> = {
  'Extra Mozzarella': '🧀',
  Parmesan: '🧀',
  Feta: '🧀',
  Gorgonzola: '🧀',
  Pepperoni: '🔴',
  Salami: '🔴',
  Ham: '🍖',
  Bacon: '🥓',
  'Grilled Chicken': '🍗',
  Mushrooms: '🍄',
  Onions: '🧅',
  'Bell Peppers': '🫑',
  'Black Olives': '🫒',
  'Cherry Tomatoes': '🍅',
  Jalapeños: '🌶️',
  'Sweet Corn': '🌽',
  Spinach: '🌿',
  'BBQ Sauce': '🟤',
  'Garlic Sauce': '🧄',
}

export function toppingEmoji(name: string): string {
  return EMOJI[name] ?? '🍕'
}

export interface Pos {
  top: number
  left: number
}

// Golden-angle spiral within the cheese disk (radius in %), seeded by topping id
// so a topping's pieces are stable and different toppings don't fully overlap.
export function scatterPositions(seed: number, count: number): Pos[] {
  const R = 34
  const golden = 2.399963
  const out: Pos[] = []
  for (let k = 0; k < count; k++) {
    const idx = k + (seed % 6)
    const r = R * Math.sqrt((idx + 0.5) / (count + (seed % 4) + 3))
    const theta = idx * golden + seed * 0.9
    out.push({ top: 50 + r * Math.sin(theta), left: 50 + r * Math.cos(theta) })
  }
  return out
}
