import { Link } from 'react-router-dom'
import { unitPrice, useCart, type LockedDeal } from '../lib/cart'
import { formatPrice } from '../lib/format'

const DELIVERY_FEE = 2.5

/** A min-spend offer the basket has not reached yet. Telling the customer how
 *  close they are is the whole reason the condition is worth having. */
export function UnlockNudge({ deal }: { deal: LockedDeal }) {
  return (
    <div className="rounded-xl bg-gold/10 px-4 py-3 text-sm text-gold ring-1 ring-gold/25">
      {deal.itemsShort !== null ? (
        <>
          Add <strong>{deal.itemsShort}</strong> more{' '}
          {deal.itemsShort === 1 ? 'item' : 'items'} to unlock{' '}
          <strong>{deal.percent}% off</strong> with {deal.label}.
        </>
      ) : (
        <>
          Add <strong className="tabular">{formatPrice(deal.shortfall ?? 0)}</strong> more to
          unlock <strong>{deal.percent}% off</strong> with {deal.label}.
        </>
      )}
    </div>
  )
}

export default function Cart() {
  const { items, subtotal, discount, setQuantity, removeItem, dealFor, nextUnlock } = useCart()

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-24 text-center">
        <div className="text-6xl">🛒</div>
        <h1 className="mt-4 font-display text-3xl font-bold">Your cart is empty</h1>
        <p className="mt-3 text-muted">Add a pizza or two and they'll show up here.</p>
        <Link to="/menu" className="btn btn-primary mt-6 px-6 py-3">
          Start an order
        </Link>
      </div>
    )
  }

  const total = subtotal - discount + DELIVERY_FEE

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="font-display text-3xl font-bold">Your order</h1>

      <div className="mt-8 grid gap-6 lg:grid-cols-3 lg:gap-8">
        <ul className="space-y-3 lg:col-span-2">
          {items.map((item) => {
            const line = unitPrice(item) * item.quantity
            const deal = dealFor(item)
            return (
              <li key={item.id} className="card flex gap-3 p-3 sm:gap-4 sm:p-4">
                <img
                  src={item.imageUrl}
                  alt={item.name}
                  className="h-20 w-20 shrink-0 rounded-xl object-cover sm:h-24 sm:w-28"
                />
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-display text-base font-bold sm:text-lg">{item.name}</h3>
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      className="btn-ghost shrink-0 text-sm"
                    >
                      Remove
                    </button>
                  </div>
                  <p className="mt-1 text-sm text-muted line-clamp-2">
                    {item.toppings.length > 0
                      ? item.toppings.map((t) => t.name).join(', ')
                      : 'Classic, no extra toppings'}
                    {item.glutenFree && ' · Gluten-free crust'}
                  </p>
                  {deal && (
                    <p className="mt-1 text-xs font-semibold text-basil">
                      {deal.percent}% off · {deal.label} (−{formatPrice(deal.amount)})
                    </p>
                  )}

                  <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                    <div className="flex items-center gap-1 rounded-full bg-raise p-1 ring-1 ring-line">
                      <button
                        type="button"
                        onClick={() => setQuantity(item.id, item.quantity - 1)}
                        className="grid h-7 w-7 place-items-center rounded-full text-lg font-bold text-muted transition-colors hover:bg-line hover:text-cream"
                        aria-label={`Decrease ${item.name} quantity`}
                      >
                        −
                      </button>
                      <span className="tabular w-6 text-center text-sm font-semibold">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => setQuantity(item.id, item.quantity + 1)}
                        className="grid h-7 w-7 place-items-center rounded-full text-lg font-bold text-muted transition-colors hover:bg-line hover:text-cream"
                        aria-label={`Increase ${item.name} quantity`}
                      >
                        +
                      </button>
                    </div>
                    <span className="tabular flex flex-col items-end leading-tight">
                      {deal && (
                        <span className="text-xs text-muted line-through">{formatPrice(line)}</span>
                      )}
                      <span className="font-bold text-flame">
                        {formatPrice(line - (deal?.amount ?? 0))}
                      </span>
                    </span>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>

        <aside className="card h-fit p-5 sm:p-6 lg:sticky lg:top-24">
          <h2 className="font-display text-xl font-bold">Summary</h2>
          <dl className="tabular mt-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted">Subtotal</dt>
              <dd>{formatPrice(subtotal)}</dd>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-basil">
                <dt>Deal savings</dt>
                <dd>−{formatPrice(discount)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-muted">Delivery</dt>
              <dd>{formatPrice(DELIVERY_FEE)}</dd>
            </div>
            <div className="mt-2 flex justify-between border-t border-line pt-3 text-base font-bold">
              <dt>Total</dt>
              <dd className="text-flame">{formatPrice(total)}</dd>
            </div>
          </dl>

          {nextUnlock && (
            <div className="mt-4">
              <UnlockNudge deal={nextUnlock} />
            </div>
          )}

          <Link to="/checkout" className="btn btn-primary mt-5 w-full px-6 py-3">
            Go to checkout
          </Link>
        </aside>
      </div>
    </div>
  )
}
