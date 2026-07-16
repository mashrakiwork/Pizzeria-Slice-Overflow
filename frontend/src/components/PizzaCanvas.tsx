import type { Topping } from '../lib/types'
import { scatterPositions, toppingEmoji } from '../lib/toppingVisuals'

const PIECES_PER_TOPPING = 6

/** Renders a stylized pizza with the selected toppings scattered on top. */
export default function PizzaCanvas({ toppings }: { toppings: Topping[] }) {
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[380px] select-none">
      {/* Crust */}
      <div
        className="absolute inset-0 rounded-full"
        style={{
          background: 'radial-gradient(circle at 50% 45%, #e9b16a 0%, #d98f43 78%, #b9722f 100%)',
          boxShadow: 'inset 0 0 24px rgba(120,60,10,0.55), 0 24px 50px -20px rgba(0,0,0,0.8)',
        }}
      />
      {/* Tomato sauce */}
      <div
        className="absolute inset-[7%] rounded-full"
        style={{ background: 'radial-gradient(circle at 50% 45%, #d33a2c 0%, #b62d22 100%)' }}
      />
      {/* Melted cheese */}
      <div
        className="absolute inset-[10%] rounded-full"
        style={{
          background:
            'radial-gradient(circle at 38% 34%, #ffe08a 0%, #f6c74e 55%, #edb63c 100%)',
          boxShadow: 'inset 0 0 30px rgba(180,120,20,0.35)',
        }}
      />

      {/* Toppings */}
      {toppings.map((t) =>
        scatterPositions(t.id, PIECES_PER_TOPPING).map((pos, i) => (
          <span
            key={`${t.id}-${i}`}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 text-2xl drop-shadow-sm sm:text-[1.7rem]"
            style={{ top: `${pos.top}%`, left: `${pos.left}%` }}
          >
            {toppingEmoji(t.name)}
          </span>
        )),
      )}
    </div>
  )
}
