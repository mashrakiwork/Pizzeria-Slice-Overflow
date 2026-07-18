import { Link } from 'react-router-dom'
import { unitPrice, useCart } from '../lib/cart'
import { formatPrice } from '../lib/format'

const DELIVERY_FEE = 2.5

export default function Cart() {
  const { items, subtotal, discount, setQuantity, removeItem, dealFor } = useCart()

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

  const total = subtotal - discount + DELIVERY_FEE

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
                className="aspect-[4/3] h-24 w-32 shrink-0 rounded-xl object-cover"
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
                <p className="mt-1 text-sm text-muted">
                  {item.toppings.length > 0
                    ? item.toppings.map((t) => t.name).join(', ')
                    : 'Classic — no extra toppings'}
                  {item.glutenFree && ' · Gluten-free crust'}
                </p>
                {(() => {
                  const deal = dealFor(item)
                  return deal ? (
                    <p className="mt-1 text-xs font-semibold text-basil">
                      {deal.percent}% off · {deal.label} (−{formatPrice(deal.amount)})
                    </p>
                  ) : null
                })()}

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
                  {(() => {
                    const line = unitPrice(item) * item.quantity
                    const deal = dealFor(item)
                    return deal ? (
                      <span className="flex flex-col items-end leading-tight">
                        <span className="text-xs text-muted line-through">{formatPrice(line)}</span>
                        <span className="font-bold text-orange">{formatPrice(line - deal.amount)}</span>
                      </span>
                    ) : (
                      <span className="font-bold text-orange">{formatPrice(line)}</span>
                    )
                  })()}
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
              <dd className="text-orange">{formatPrice(total)}</dd>
            </div>
          </dl>
          <Link
            to="/checkout"
            className="btn-primary mt-6 block w-full rounded-full px-6 py-3 text-center font-semibold"
          >
            Go to checkout
          </Link>
        </aside>
      </div>
    </div>
  )
}
