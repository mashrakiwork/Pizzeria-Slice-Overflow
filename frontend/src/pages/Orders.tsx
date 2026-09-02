import { Link, useLocation } from 'react-router-dom'
import Chip from '../components/Chip'
import { ChevronIcon, ScooterIcon } from '../components/Icons'
import { ErrorBox, Spinner } from '../components/StateBlocks'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { formatClock } from '../lib/format'
import { useMoney } from '../lib/money'
import type { Order } from '../lib/types'
import { useApiData } from '../lib/useFetch'
import { useLiveTracking } from '../lib/useLiveTracking'
import { useLocale } from '../lib/i18n'
import { formatDateTime } from '../lib/format'
import { useTranslation } from 'react-i18next'

// Keys off the server's stage identifiers, never its English labels, so the
// tracker reads in whatever language the page is in.
const STAGE_KEY: Record<string, string> = {
  pending: 'tracking.stages.pending',
  confirmed: 'tracking.stops.confirmed',
  preparing: 'tracking.stops.preparing',
  out_for_delivery: 'tracking.stops.out_for_delivery',
  delivered: 'tracking.stops.delivered',
  cancelled: 'tracking.stages.cancelled',
}

function OrderCard({ order }: { order: Order }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { format } = useMoney()
  const live = useLiveTracking(order.tracking)
  const stage = live?.stage ?? order.status
  const active = live !== null && !live.delivered
  const itemCount = order.items.reduce((n, it) => n + it.quantity, 0)

  return (
    <Link
      to={`/orders/${order.number}`}
      className="card hover-lift block overflow-hidden transition-colors"
    >
      {/* An order still in flight leads with where it is; a finished one leads
       * with what it was. */}
      {active && live && (
        <div className="flex items-center gap-3 bg-flame/10 px-5 py-3">
          <ScooterIcon size={30} className="animate-wobble shrink-0 text-flame" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-cream">
              {STAGE_KEY[stage] ? t(STAGE_KEY[stage]) : stage}
            </p>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-raise">
              <div
                className="h-full rounded-full bg-gradient-to-r from-flame to-ember transition-[width] duration-700 ease-linear rtl:bg-gradient-to-l"
                style={{ width: `${live.progress * 100}%` }}
              />
            </div>
          </div>
          <span
            className={`tabular shrink-0 text-sm font-bold ${
              live.overdue ? 'text-ember' : 'text-flame'
            }`}
          >
            {formatClock(live.secondsToEta)}
          </span>
        </div>
      )}

      <div className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="font-display text-lg font-bold">
              {t('orders.numberLabel')} <bdi className="tabular">#{order.number}</bdi>
            </h3>
            <p className="text-sm text-muted">{formatDateTime(order.created_at, locale)}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!active && (
              <Chip tone={stage === 'delivered' ? 'vegan' : 'neutral'} size="xs">
                {STAGE_KEY[stage] ? t(STAGE_KEY[stage]) : stage}
              </Chip>
            )}
            <ChevronIcon size={18} className="text-muted" />
          </div>
        </div>

        <p className="mt-3 truncate text-sm text-muted">
          {order.items.map((it, i) => (
            <span key={`${it.name}-${i}`}>
              {i > 0 && ' · '}
              <bdi>{it.quantity}×</bdi> {it.name}
            </span>
          ))}
        </p>

        <div className="tabular mt-3 flex items-baseline justify-between border-t border-line pt-3">
          <span className="text-sm text-muted">
            {/* Count what was ordered, not how many lines it took, "1 item"
              * for two pizzas reads as a mistake. */}
            <bdi>{t('orders.itemCount', { count: itemCount })}</bdi>
            {order.discount > 0 && (
              <span className="text-basil">
                {' · '}
                <bdi>{t('orders.saved', { amount: format(order.discount) })}</bdi>
              </span>
            )}
          </span>
          <span className="text-base font-bold text-flame">{format(order.total)}</span>
        </div>
      </div>
    </Link>
  )
}

export default function Orders() {
  const { t } = useTranslation()
  const { user, loading: authLoading } = useAuth()
  const location = useLocation()
  const justPlaced = (location.state as { justPlaced?: string } | null)?.justPlaced
  const { data: orders, loading, error } = useApiData(() => api.myOrders())

  if (authLoading) return null
  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <h1 className="font-display text-2xl font-bold">{t('orders.signInRequired')}</h1>
        <Link to="/login?next=/orders" className="btn btn-primary mt-6 px-6 py-3">
          {t('auth.signIn')}
        </Link>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="font-display text-3xl font-bold">{t('orders.title')}</h1>

      {justPlaced && (
        <Link
          to={`/orders/${justPlaced}`}
          className="mt-6 flex items-center gap-3 rounded-2xl bg-basil/10 px-4 py-3 text-basil ring-1 ring-basil/25"
        >
          <span className="text-lg">🎉</span>
          <span className="flex-1 text-sm font-semibold">
            {t('orders.justPlaced', { number: justPlaced })}
          </span>
          <ChevronIcon size={18} />
        </Link>
      )}

      {error && <ErrorBox message={error} />}
      {loading && <Spinner />}

      {!loading &&
        orders &&
        (orders.length === 0 ? (
          <div className="py-16 text-center text-muted">
            <p>{t('orders.empty')}</p>
            <Link to="/menu" className="btn btn-primary mt-4 px-6 py-3">
              {t('orders.startOrder')}
            </Link>
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            {orders.map((o) => (
              <OrderCard key={o.id} order={o} />
            ))}
          </div>
        ))}
    </div>
  )
}
