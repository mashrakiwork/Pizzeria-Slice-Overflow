import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import DeliveryTracker from '../components/DeliveryTracker'
import { ChevronIcon, ClockIcon } from '../components/Icons'
import { ErrorBox, Spinner } from '../components/StateBlocks'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { formatClock, formatDateTime, formatTime } from '../lib/format'
import { useTranslation } from 'react-i18next'
import { useLocale } from '../lib/i18n'
import { useMoney } from '../lib/money'
import type { Order } from '../lib/types'
import { useLiveTracking } from '../lib/useLiveTracking'

function SignInWall() {
  const { t } = useTranslation()
  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      <h1 className="font-display text-2xl font-bold">{t('tracking.signInRequired')}</h1>
      <Link to="/login?next=/orders" className="btn btn-primary mt-6 px-6 py-3">
        {t('auth.signIn')}
      </Link>
    </div>
  )
}

export default function OrderTracking() {
  const { t, i18n } = useTranslation()
  const locale = useLocale()
  const { number = '' } = useParams()
  const { user, loading: authLoading } = useAuth()

  const [order, setOrder] = useState<Order | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [rushing, setRushing] = useState(false)

  const load = useCallback(async () => {
    try {
      setOrder(await api.order(number))
      setError(null)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }, [number])

  // Refetched on a language change as well as on sign-in: an order's line
  // names are translated server-side, so the payload is only right for the
  // language it was asked in.
  useEffect(() => {
    if (user) void load()
  }, [user, load, i18n.resolvedLanguage])

  // The tracker ticks locally off the timestamps the server already sent, so
  // this page holds one connection's worth of data and no polling loop.
  const live = useLiveTracking(order?.tracking ?? null)

  async function rush(target: 'next' | 'delivered') {
    setRushing(true)
    try {
      setOrder(await api.rushOrder(number, target))
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setRushing(false)
    }
  }

  if (authLoading) return null
  if (!user) return <SignInWall />
  if (loading) return <Spinner />
  if (error && !order) return <ErrorBox message={error} />
  if (!order) return null

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Link
        to="/orders"
        className="inline-flex items-center gap-1 text-sm font-medium text-muted hover:text-cream"
      >
        <ChevronIcon size={16} className="rotate-180" />
        {t('tracking.allOrders')}
      </Link>

      {/* bdi around the number: an order code is a left-to-right run, and
        * without the isolate the "#" is a neutral character that bidi drags to
        * the far side of the digits on a Hebrew page. */}
      <h1 className="mt-3 font-display text-3xl font-bold">
        {t('orders.numberLabel')}{' '}
        <bdi className="tabular text-flame">#{order.number}</bdi>
      </h1>
      <p className="mt-1 text-sm text-muted">
        {t('tracking.placedAt', { time: formatDateTime(order.created_at, locale) })}
      </p>

      {live ? (
        <>
          <section className="card mt-6 overflow-hidden">
            <Headline live={live} promisedAt={order.tracking?.promised_at ?? null} />
            <div className="px-5 pb-6 pt-2 sm:px-7">
              <DeliveryTracker live={live} />
            </div>
          </section>

          <DemoControls
            delivered={live.delivered}
            rushing={rushing}
            onRush={rush}
          />
        </>
      ) : (
        <div className="card mt-6 p-6 text-center text-muted">
          <p>{t('tracking.unpaid')}</p>
        </div>
      )}

      <OrderSummary order={order} />
    </div>
  )
}

/** The big number at the top: what the customer actually came here to see. */
function Headline({
  live,
  promisedAt,
}: {
  live: ReturnType<typeof useLiveTracking> & object
  promisedAt: string | null
}) {
  const { t } = useTranslation()
  const locale = useLocale()
  if (live.delivered) {
    return (
      <div className="bg-basil/10 px-5 py-6 text-center sm:px-7">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-basil">
          {t('tracking.stops.delivered')}
        </p>
        <p className="mt-2 font-display text-4xl font-extrabold text-cream">
          {t('tracking.enjoy')} 🍕
        </p>
        <p className="tabular mt-2 text-sm text-muted">
          {t('tracking.doorToDoor', { time: formatClock(live.elapsedSeconds) })}
        </p>
      </div>
    )
  }

  const late = live.overdue
  return (
    <div className={`px-5 py-6 text-center sm:px-7 ${late ? 'bg-ember/10' : 'bg-flame/10'}`}>
      <p
        className={`text-sm font-semibold uppercase tracking-[0.2em] ${
          late ? 'text-ember' : 'text-flame'
        }`}
      >
        {late ? t('tracking.late') : t('tracking.arrivingIn')}
      </p>
      <p className="tabular mt-2 font-display text-5xl font-extrabold text-cream">
        {formatClock(live.secondsToEta)}
      </p>
      <p className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-sm text-muted">
        <span className="tabular inline-flex items-center gap-1.5">
          <ClockIcon size={14} />{' '}
          {t('tracking.elapsedValue', { time: formatClock(live.elapsedSeconds) })}
        </span>
        {promisedAt && (
          <span className="tabular">
            {t('tracking.promisedBy', { time: formatTime(promisedAt, locale) })}
          </span>
        )}
      </p>
    </div>
  )
}

/** Nobody watches a real 30-minute timer to review a portfolio project. */
function DemoControls({
  delivered,
  rushing,
  onRush,
}: {
  delivered: boolean
  rushing: boolean
  onRush: (target: 'next' | 'delivered') => void
}) {
  const { t } = useTranslation()
  if (delivered) return null
  return (
    <div className="mt-4 rounded-2xl border border-dashed border-line px-4 py-4 text-center">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted">
        {t('tracking.demoControls')}
      </p>
      <p className="mt-1 text-sm text-muted">{t('tracking.rushHint')}</p>
      <div className="mt-3 flex flex-wrap justify-center gap-2">
        <button
          type="button"
          disabled={rushing}
          onClick={() => onRush('next')}
          className="btn btn-secondary px-5 py-2.5 text-sm"
        >
          {t('tracking.rush')}
        </button>
        <button
          type="button"
          disabled={rushing}
          onClick={() => onRush('delivered')}
          className="btn btn-primary px-5 py-2.5 text-sm"
        >
          {t('tracking.deliverNow')}
        </button>
      </div>
    </div>
  )
}

function OrderSummary({ order }: { order: Order }) {
  const { t } = useTranslation()
  const { format, formatSigned, formatIn } = useMoney()
  return (
    <section className="card mt-4 p-5 sm:p-6">
      <h2 className="font-display text-lg font-bold">{t('tracking.yourOrder')}</h2>

      <ul className="mt-4 space-y-3">
        {order.items.map((it, i) => (
          <li key={i} className="flex gap-3">
            {it.image_url && (
              <img
                src={it.image_url}
                alt=""
                loading="lazy"
                className="h-14 w-14 shrink-0 rounded-xl object-cover"
              />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-cream">
                <bdi>{it.quantity}×</bdi> {it.name}
                {it.gluten_free && (
                  <span className="text-muted"> · {t('cart.glutenFree')}</span>
                )}
              </p>
              {it.toppings.length > 0 && (
                <p className="mt-0.5 text-xs text-muted line-clamp-2">
                  {it.toppings.map((t) => t.name).join(', ')}
                </p>
              )}
              {it.deal_label && (
                <p className="mt-0.5 text-xs font-semibold text-basil">{it.deal_label}</p>
              )}
            </div>
            <span className="tabular text-sm font-semibold">
              {format(it.line_total - it.discount)}
            </span>
          </li>
        ))}
      </ul>

      <dl className="tabular mt-4 space-y-1.5 border-t border-line pt-4 text-sm">
        <Row label={t('cart.subtotal')} value={format(order.subtotal)} />
        {order.discount > 0 && (
          <Row label={t('cart.discount')} value={formatSigned(-order.discount)} tone="basil" />
        )}
        <Row label={t('cart.deliveryFee')} value={format(order.delivery_fee)} />
        <div className="mt-1 flex justify-between border-t border-line pt-3 text-base font-bold">
          <dt>{t('cart.total')}</dt>
          <dd className="text-flame">{format(order.total)}</dd>
        </div>
        {/* What actually left the customer's account. Shown only when it
          * differs from the base currency, since otherwise it just repeats
          * the line above. The order carries its own rate, so this stays
          * correct even after the rate moves. */}
        {order.currency !== 'USD' && (
          <div className="flex justify-between pt-1 text-xs text-muted">
            <dt>{t('tracking.charged')}</dt>
            <dd>{formatIn(order.total_charged, order.currency)}</dd>
          </div>
        )}
      </dl>

      <div className="mt-5 border-t border-line pt-4 text-sm">
        <p className="font-semibold text-cream">{t('tracking.deliveringTo')}</p>
        <p className="mt-1 text-muted">{order.delivery_name}</p>
        <p className="text-muted">{order.delivery_address}</p>
        <p className="text-muted">{order.delivery_phone}</p>
      </div>
    </section>
  )
}

function Row({ label, value, tone }: { label: string; value: string; tone?: 'basil' }) {
  return (
    <div className={`flex justify-between ${tone === 'basil' ? 'text-basil' : ''}`}>
      <dt className={tone ? '' : 'text-muted'}>{label}</dt>
      <dd>{value}</dd>
    </div>
  )
}
