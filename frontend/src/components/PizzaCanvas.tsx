import ToppingSprite from './ToppingSprite'
import { layoutToppings, spriteFor, type Placement } from '../lib/toppingVisuals'

export interface PizzaTopping {
  id: number
  name: string
  placement: Placement
}

// A photographed cheese base (transparent PNG) with topping cutouts scattered
// across the chosen region of each topping.
const BASE_IMG = '/assets/pizza-base.png'

export default function PizzaCanvas({ toppings }: { toppings: PizzaTopping[] }) {
  // One shared layout so pieces from different toppings never stack.
  const layout = layoutToppings(toppings)
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[28.75rem] select-none">
      {/* Cheese base */}
      <img
        src={BASE_IMG}
        alt="Pizza base"
        className="absolute inset-0 h-full w-full object-contain drop-shadow-[0_20px_40px_rgba(0,0,0,0.6)]"
      />

      {/* Toppings */}
      {layout.map((t) =>
        t.positions.map((pos, i) => (
          <span
            key={`${t.id}-${i}`}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
            style={{ top: `${pos.top}%`, left: `${pos.left}%` }}
          >
            <ToppingSprite sprite={spriteFor(t.name)} size={54} />
          </span>
        )),
      )}
    </div>
  )
}
