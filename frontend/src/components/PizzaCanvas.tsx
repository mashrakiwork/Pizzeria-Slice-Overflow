import ToppingSprite from './ToppingSprite'
import { pieceCount, scatterInRegion, spriteFor, type Placement } from '../lib/toppingVisuals'

export interface PizzaTopping {
  id: number
  name: string
  placement: Placement
}

// A real photographic cheese base (Unsplash, license-clear) cropped to a circle,
// with SVG topping sprites scattered across the chosen region of each topping.
const BASE_IMG =
  'https://images.unsplash.com/photo-1548369937-47519962c11a?w=700&q=75&auto=format&fit=crop'

export default function PizzaCanvas({ toppings }: { toppings: PizzaTopping[] }) {
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[400px] select-none">
      {/* Cheese base */}
      <div className="absolute inset-0 overflow-hidden rounded-full ring-1 ring-black/40 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.9)]">
        <img
          src={BASE_IMG}
          alt="Pizza base"
          className="h-full w-full scale-[1.35] object-cover"
        />
      </div>

      {/* Toppings */}
      {toppings.map((t) =>
        scatterInRegion(t.id, t.placement, pieceCount(t.placement)).map((pos, i) => (
          <span
            key={`${t.id}-${i}`}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
            style={{ top: `${pos.top}%`, left: `${pos.left}%` }}
          >
            <ToppingSprite sprite={spriteFor(t.name)} />
          </span>
        )),
      )}
    </div>
  )
}
