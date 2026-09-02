import { useTranslation } from 'react-i18next'
import ToppingSprite from './ToppingSprite'
import { layoutToppings, spriteFor, type Placement } from '../lib/toppingVisuals'

export interface PizzaTopping {
  id: number
  name: string
  slug: string
  placement: Placement
}

// A photographed cheese base (transparent PNG) with topping cutouts scattered
// across the chosen region of each topping.
const BASE_IMG = '/assets/pizza-base.png'

/**
 * A topping's width as a percentage of the pizza's.
 *
 * Derived from the sizes this was tuned at: a 54px sprite on a 460px pizza.
 * A percentage rather than a pixel count, because the pizza is drawn at very
 * different widths on a phone and on a desktop and a topping has to stay in
 * proportion to the pie. At a fixed 54px, shrinking the pizza for the phone
 * layout left each piece taking a quarter of it.
 *
 * Expressed in CSS rather than measured with a ResizeObserver so it is right
 * on the first paint, with no observer to wire up and nothing to re-render.
 */
const SPRITE_PERCENT = (54 / 460) * 100

export default function PizzaCanvas({ toppings }: { toppings: PizzaTopping[] }) {
  const { t } = useTranslation()
  // One shared layout so pieces from different toppings never stack.
  const layout = layoutToppings(toppings)

  return (
    <div className="relative mx-auto aspect-square w-full max-w-[28.75rem] select-none">
      {/* Cheese base */}
      <img
        src={BASE_IMG}
        alt={t('builder.pizzaPreview')}
        className="absolute inset-0 h-full w-full object-contain drop-shadow-[0_20px_40px_rgba(0,0,0,0.6)]"
      />

      {/* Toppings */}
      {layout.map((t) =>
        t.positions.map((pos, i) => (
          <span
            key={`${t.id}-${i}`}
            // Physical `left`, deliberately, and it does not mirror for
            // Hebrew. The placement vocabulary the customer chose from is
            // physical too - "Left half", "Top-right quarter" - so the pizza
            // has to keep its sides whichever way the page runs, or the
            // preview would contradict the label that put the topping there.
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
            // The percentage lives on this wrapper, not on the sprite. The
            // wrapper is absolutely positioned, so its percentage resolves
            // against the pizza; a percentage on the sprite would resolve
            // against this wrapper's own content width, which is circular.
            style={{
              top: `${pos.top}%`,
              left: `${pos.left}%`,
              width: `${SPRITE_PERCENT}%`,
            }}
          >
            {/* 100% of the wrapper, so each topping's own scale still applies. */}
            <ToppingSprite sprite={spriteFor(t.slug)} size={100} unit="%" />
          </span>
        )),
      )}
    </div>
  )
}
