import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ClockIcon } from '../components/Icons'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { unitPrice, useCart } from '../lib/cart'
import { formatPrice } from '../lib/format'
import { UnlockNudge } from './Cart'

const inputClass =
  'w-full rounded-xl bg-raise px-4 py-3 text-cream outline-none ring-1 ring-line transition-colors placeholder:text-muted focus:ring-2 focus:ring-flame'

const DELIVERY_FEE = 2.5

export default function Checkout() {
  const { user, loading } = useAuth()
  const { items, subtotal, discount, clear, dealFor, nextUnlock } = useCart()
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
        <Link to="/login?next=/checkout" className="btn btn-primary mt-6 px-6 py-3">
          Sign in to continue
        </Link>
      </div>
    )
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <h1 className="font-display text-2xl font-bold">Your cart is empty</h1>
        <Link to="/menu" className="btn btn-primary mt-6 px-6 py-3">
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
      // Confirming is also what starts the kitchen clock.
      const order = await api.confirmOrder(checkout.order.number)
      clear()
      navigate('/orders', { state: { justPlaced: order.number } })
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setPlacing(false)
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="font-display text-3xl font-bold">Checkout</h1>

      <div className="mt-8 grid gap-6 lg:grid-cols-3 lg:gap-8">
        <div className="space-y-6 lg:col-span-2">
          <section className="card p-5 sm:p-6">
            <h2 className="font-display text-xl font-bold">Delivery details</h2>
            <div className="mt-4 space-y-3">
              <input
                className={inputClass}
                placeholder="Full name"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <input
                className={inputClass}
                placeholder="Phone number"
                autoComplete="tel"
                inputMode="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
              <input
                className={inputClass}
                placeholder="Delivery address"
                autoComplete="street-address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
            </div>
            <p className="mt-3 flex items-center gap-1.5 text-xs text-muted">
              <ClockIcon size={14} className="text-flame" />
              We aim to have it with you inside 30 minutes, you can watch it travel.
            </p>
          </section>

          <section className="card p-5 sm:p-6">
            <h2 className="font-display text-xl font-bold">Payment</h2>
            <div className="mt-4 rounded-xl bg-raise p-4 ring-1 ring-line">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-muted">Card</span>
                <span className="rounded-full bg-basil/15 px-2.5 py-0.5 text-xs font-semibold text-basil">
                  Test mode
                </span>
              </div>
              <div className="tabular mt-3 rounded-lg bg-ink px-4 py-3 font-mono tracking-widest text-muted">
                4242 4242 4242 4242
              </div>
              <p className="mt-2 text-xs text-muted">
                Demo checkout, no real charge. Powered by a Stripe-test-mode-ready backend.
              </p>
            </div>
          </section>

          {error && (
            <div className="rounded-xl bg-ember/10 px-4 py-3 text-sm text-ember ring-1 ring-ember/25">
              {error}
            </div>
          )}
        </div>

        <aside className="card h-fit p-5 sm:p-6 lg:sticky lg:top-24">
          <h2 className="font-display text-xl font-bold">Order summary</h2>
          <ul className="tabular mt-4 space-y-2 text-sm">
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
          <dl className="tabular mt-4 space-y-2 border-t border-line pt-4 text-sm">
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
              <dd className="text-flame">{formatPrice(total)}</dd>
            </div>
          </dl>

          {nextUnlock && (
            <div className="mt-4">
              <UnlockNudge deal={nextUnlock} />
            </div>
          )}

          <button
            type="button"
            onClick={placeOrder}
            disabled={placing || !name || !phone || address.length < 5}
            className="btn btn-primary mt-5 w-full px-6 py-3"
          >
            {placing ? 'Placing order…' : `Pay ${formatPrice(total)}`}
          </button>
        </aside>
      </div>
    </div>
  )
}
