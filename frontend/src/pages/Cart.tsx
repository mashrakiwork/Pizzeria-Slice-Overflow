import { Link } from 'react-router-dom'
import { unitPrice, useCart } from '../lib/cart'
import { formatPrice } from '../lib/format'

const DELIVERY_FEE = 2.5

export default function Cart() {
  const { items, subtotal, setQuantity, removeItem } = useCart()

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-24 text-center">
        <div className="text-6xl">🛒</div>
        <h1 className="mt-4 font-display text-3xl font-bold">Your cart is empty</h1>
        <p className="mt-3 text-muted">Add a pizza or two and they'll show up here.</p>
        <Link to="/menu" className="btn-primary mt-6 inline-block rounded-full px-6 py-3 font-semibold">
          Start an order
        </Link>
      </div>
    )
  }

  const total = subtotal + DELIVERY_FEE

  return (
    <div className="mx-auto max-w-5xl px-4 py-12">
      <h1 className="font-display text-3xl font-bold">Your order</h1>

      <div className="mt-8 grid gap-8 lg:grid-cols-3">
        <ul className="space-y-4 lg:col-span-2">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex gap-4 rounded-2xl border border-line bg-surface p-4"
            >
              <img
                src={item.imageUrl}
                alt={item.name}
                className="h-24 w-24 shrink-0 rounded-xl object-cover"
              />
              <div className="flex flex-1 flex-col">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-display text-lg font-bold">{item.name}</h3>
                  <button
                    type="button"
                    onClick={() => removeItem(item.id)}
                    className="text-sm text-muted hover:text-tomato"
                  >
                    Remove
                  </button>
                </div>
                {item.toppings.length > 0 ? (
                  <p className="mt-1 text-sm text-muted">
                    {item.toppings.map((t) => t.name).join(', ')}
                  </p>
                ) : (
                  <p className="mt-1 text-sm text-muted">Classic — no extra toppings</p>
                )}

                <div className="mt-auto flex items-center justify-between pt-3">
                  <div className="flex items-center gap-3 rounded-full border border-line px-3 py-1">
                    <button
                      type="button"
                      onClick={() => setQuantity(item.id, item.quantity - 1)}
                      className="text-lg font-bold text-muted hover:text-cream"
                      aria-label="Decrease quantity"
                    >
                      −
                    </button>
                    <span className="w-6 text-center font-semibold">{item.quantity}</span>
                    <button
                      type="button"
                      onClick={() => setQuantity(item.id, item.quantity + 1)}
                      className="text-lg font-bold text-muted hover:text-cream"
                      aria-label="Increase quantity"
                    >
                      +
                    </button>
                  </div>
                  <span className="font-bold text-orange">
                    {formatPrice(unitPrice(item) * item.quantity)}
                  </span>
                </div>
              </div>
            </li>
          ))}
        </ul>

        <aside className="h-fit rounded-2xl border border-line bg-surface p-6 lg:sticky lg:top-24">
          <h2 className="font-display text-xl font-bold">Summary</h2>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted">Subtotal</dt>
              <dd>{formatPrice(subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">Delivery</dt>
              <dd>{formatPrice(DELIVERY_FEE)}</dd>
            </div>
            <div className="mt-2 flex justify-between border-t border-line pt-3 text-base font-bold">
              <dt>Total</dt>
              <dd className="text-orange">{formatPrice(total)}</dd>
            </div>
          </dl>
          <button
            type="button"
            disabled
            className="btn-primary mt-6 w-full cursor-not-allowed rounded-full px-6 py-3 font-semibold opacity-60"
          >
            Checkout
          </button>
          <p className="mt-2 text-center text-xs text-muted">
            Accounts, delivery details & payment are the next build step.
          </p>
        </aside>
      </div>
    </div>
  )
}
