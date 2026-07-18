import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { unitPrice, useCart } from '../lib/cart'
import { formatPrice } from '../lib/format'

const inputClass =
  'w-full rounded-lg border border-line bg-surface px-4 py-2.5 text-cream outline-none placeholder:text-muted focus:border-orange'

const DELIVERY_FEE = 2.5

export default function Checkout() {
  const { user, loading } = useAuth()
  const { items, subtotal, discount, clear, dealFor } = useCart()
  const navigate = useNavigate()

  const [name, setName] = useState(user?.full_name ?? '')
  const [phone, setPhone] = useState(user?.phone ?? '')
  const [address, setAddress] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [placing, setPlacing] = useState(false)

  if (loading) return null

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <h1 className="font-display text-2xl font-bold">Please sign in to check out</h1>
        <p className="mt-2 text-muted">Create an account or continue as a guest with your phone.</p>
        <Link
          to="/login?next=/checkout"
          className="btn-primary mt-6 inline-block rounded-full px-6 py-3 font-semibold"
        >
          Sign in to continue
        </Link>
      </div>
    )
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <h1 className="font-display text-2xl font-bold">Your cart is empty</h1>
        <Link to="/menu" className="btn-primary mt-6 inline-block rounded-full px-6 py-3 font-semibold">
          Browse the menu
        </Link>
      </div>
    )
  }

  const total = subtotal - discount + DELIVERY_FEE

  async function placeOrder() {
    setPlacing(true)
    setError(null)
    try {
      const payload = {
        items: items.map((it) => ({
          slug: it.slug,
          topping_ids: it.toppings.map((t) => t.id),
          quantity: it.quantity,
          gluten_free: it.glutenFree ?? false,
        })),
        delivery: { name, phone, address },
      }
      const checkout = await api.createOrder(payload)
      // Dev/mock provider settles immediately. (With real Stripe keys, this is
      // where Stripe Elements would confirm the card before we confirm.)
      const order = await api.confirmOrder(checkout.order.id)
      clear()
      navigate('/orders', { state: { justPlaced: order.number } })
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setPlacing(false)
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-12">
      <h1 className="font-display text-3xl font-bold">Checkout</h1>

      <div className="mt-8 grid gap-8 lg:grid-cols-3">
        <div className="space-y-8 lg:col-span-2">
          <section>
            <h2 className="font-display text-xl font-bold">Delivery details</h2>
            <div className="mt-4 space-y-3">
              <input className={inputClass} placeholder="Full name" value={name}
                onChange={(e) => setName(e.target.value)} />
              <input className={inputClass} placeholder="Phone number" value={phone}
                onChange={(e) => setPhone(e.target.value)} />
              <input className={inputClass} placeholder="Delivery address" value={address}
                onChange={(e) => setAddress(e.target.value)} />
            </div>
          </section>

          <section>
            <h2 className="font-display text-xl font-bold">Payment</h2>
            <div className="mt-4 rounded-xl border border-line bg-surface p-5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-muted">Card</span>
                <span className="rounded bg-basil/15 px-2 py-0.5 text-xs font-semibold text-basil">
                  Test mode
                </span>
              </div>
              <div className="mt-3 rounded-lg bg-raise px-4 py-3 font-mono tracking-widest text-muted">
                4242 4242 4242 4242
              </div>
              <p className="mt-2 text-xs text-muted">
                Demo checkout — no real charge. Powered by a Stripe-test-mode-ready backend.
              </p>
            </div>
          </section>

          {error && (
            <div className="rounded-lg bg-tomato/10 px-4 py-3 text-sm text-tomato">{error}</div>
          )}
        </div>

        <aside className="h-fit rounded-2xl border border-line bg-surface p-6 lg:sticky lg:top-24">
          <h2 className="font-display text-xl font-bold">Order summary</h2>
          <ul className="mt-4 space-y-2 text-sm">
            {items.map((it) => {
              const line = unitPrice(it) * it.quantity
              const deal = dealFor(it)
              return (
                <li key={it.id} className="flex justify-between gap-3">
                  <span className="text-muted">
                    {it.quantity}× {it.name}
                    {it.glutenFree && <span className="text-xs"> · GF crust</span>}
                    {deal && (
                      <span className="block text-xs text-basil">
                        {deal.percent}% off · {deal.label}
                      </span>
                    )}
                  </span>
                  <span>{formatPrice(line - (deal?.amount ?? 0))}</span>
                </li>
              )
            })}
          </ul>
          <dl className="mt-4 space-y-2 border-t border-line pt-4 text-sm">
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
            <div className="flex justify-between border-t border-line pt-2 text-base font-bold">
              <dt>Total</dt>
              <dd className="text-orange">{formatPrice(total)}</dd>
            </div>
          </dl>
          <button
            type="button"
            onClick={placeOrder}
            disabled={placing || !name || !phone || address.length < 5}
            className="btn-primary mt-6 w-full rounded-full px-6 py-3 font-semibold disabled:opacity-60"
          >
            {placing ? 'Placing order…' : `Pay ${formatPrice(total)}`}
          </button>
        </aside>
      </div>
    </div>
  )
}
