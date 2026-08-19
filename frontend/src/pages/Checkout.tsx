import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router-dom'
import { ClockIcon } from '../components/Icons'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { unitPrice, useCart } from '../lib/cart'
import { useMoney } from '../lib/money'
import { UnlockNudge } from './Cart'

const inputClass =
  'w-full rounded-xl bg-raise px-4 py-3 text-cream outline-none ring-1 ring-line transition-colors placeholder:text-muted focus:ring-2 focus:ring-flame'

const DELIVERY_FEE = 2.5

export default function Checkout() {
  const { t } = useTranslation()
  const { format, formatSigned, currency } = useMoney()
  const { user, loading } = useAuth()
  const { items, subtotal, discount, clear, dealFor, nextUnlock, coupon, couponDiscount } =
    useCart()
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
        <h1 className="font-display text-2xl font-bold">{t('checkout.signInRequired')}</h1>
        <p className="mt-2 text-muted">{t('checkout.signInHint')}</p>
        <Link to="/login?next=/checkout" className="btn btn-primary mt-6 px-6 py-3">
          {t('auth.signIn')}
        </Link>
      </div>
    )
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <h1 className="font-display text-2xl font-bold">{t('cart.empty')}</h1>
        <Link to="/menu" className="btn btn-primary mt-6 px-6 py-3">
          {t('cart.browse')}
        </Link>
      </div>
    )
  }

  const total = subtotal - discount - couponDiscount + DELIVERY_FEE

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
        // The server prices in its base currency regardless. This only
        // decides what the charge is taken in, and it records the rate.
        currency,
        // Revalidated and recomputed server-side. What the cart previewed is
        // never what gets charged.
        coupon_code: coupon?.code,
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
      <h1 className="font-display text-3xl font-bold">{t('checkout.title')}</h1>

      <div className="mt-8 grid gap-6 lg:grid-cols-3 lg:gap-8">
        <div className="space-y-6 lg:col-span-2">
          <section className="card p-5 sm:p-6">
            <h2 className="font-display text-xl font-bold">{t('checkout.delivery')}</h2>
            <div className="mt-4 space-y-3">
              <input
                className={inputClass}
                placeholder={t('checkout.name')}
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <input
                className={inputClass}
                placeholder={t('checkout.phone')}
                autoComplete="tel"
                inputMode="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
              <input
                className={inputClass}
                placeholder={t('checkout.address')}
                autoComplete="street-address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
            </div>
            <p className="mt-3 flex items-center gap-1.5 text-xs text-muted">
              <ClockIcon size={14} className="text-flame" />
              {t('checkout.promise')}
            </p>
          </section>

          <section className="card p-5 sm:p-6">
            <h2 className="font-display text-xl font-bold">{t('checkout.payment')}</h2>
            <div className="mt-4 rounded-xl bg-raise p-4 ring-1 ring-line">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-muted">{t('checkout.card')}</span>
                <span className="rounded-full bg-basil/15 px-2.5 py-0.5 text-xs font-semibold text-basil">
                  {t('checkout.testMode')}
                </span>
              </div>
              <div className="tabular mt-3 rounded-lg bg-ink px-4 py-3 font-mono tracking-widest text-muted">
                4242 4242 4242 4242
              </div>
              <p className="mt-2 text-xs text-muted">{t('checkout.mockNotice')}</p>
            </div>
          </section>

          {error && (
            <div className="rounded-xl bg-ember/10 px-4 py-3 text-sm text-ember ring-1 ring-ember/25">
              {error}
            </div>
          )}
        </div>

        <aside className="card h-fit p-5 sm:p-6 lg:sticky lg:top-24">
          <h2 className="font-display text-xl font-bold">{t('checkout.summary')}</h2>
          <ul className="tabular mt-4 space-y-2 text-sm">
            {items.map((it) => {
              const line = unitPrice(it) * it.quantity
              const deal = dealFor(it)
              return (
                <li key={it.id} className="flex justify-between gap-3">
                  <span className="text-muted">
                    <bdi>{it.quantity}×</bdi> {it.name}
                    {it.glutenFree && (
                      <span className="text-xs"> · {t('cart.glutenFree')}</span>
                    )}
                    {deal && (
                      <span className="block text-xs text-basil">
                        {t('deals.applied', { percent: deal.percent, title: deal.label })}
                      </span>
                    )}
                  </span>
                  <span>{format(line - (deal?.amount ?? 0))}</span>
                </li>
              )
            })}
          </ul>
          <dl className="tabular mt-4 space-y-2 border-t border-line pt-4 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted">{t('cart.subtotal')}</dt>
              <dd>{format(subtotal)}</dd>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-basil">
                <dt>{t('cart.discount')}</dt>
                <dd>{formatSigned(-discount)}</dd>
              </div>
            )}
            {couponDiscount > 0 && (
              <div className="flex justify-between text-basil">
                <dt className="tabular">{coupon?.code}</dt>
                <dd>{formatSigned(-couponDiscount)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-muted">{t('cart.deliveryFee')}</dt>
              <dd>{format(DELIVERY_FEE)}</dd>
            </div>
            <div className="flex justify-between border-t border-line pt-2 text-base font-bold">
              <dt>{t('cart.total')}</dt>
              <dd className="text-flame">{format(total)}</dd>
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
            {placing ? t('checkout.placing') : t('checkout.pay', { amount: format(total) })}
          </button>
        </aside>
      </div>
    </div>
  )
}
