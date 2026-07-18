import { Link, useLocation } from 'react-router-dom'
import { ErrorBox, Spinner } from '../components/StateBlocks'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { formatPrice } from '../lib/format'
import type { Order } from '../lib/types'
import { useFetch } from '../lib/useFetch'

function StatusBadge({ label, tone }: { label: string; tone: 'green' | 'amber' | 'gray' }) {
  const cls = {
    green: 'bg-basil/15 text-basil',
    amber: 'bg-amber/15 text-amber',
    gray: 'bg-raise text-muted',
  }[tone]
  return <span className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${cls}`}>{label}</span>
}

function OrderCard({ order }: { order: Order }) {
  const paid = order.payment_status === 'paid'
  return (
    <div className="rounded-2xl border border-line bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-lg font-bold">Order #{order.number}</h3>
          <p className="text-sm text-muted">{new Date(order.created_at).toLocaleString()}</p>
        </div>
        <div className="flex gap-2">
          <StatusBadge label={order.status.replace(/_/g, ' ')} tone="gray" />
          <StatusBadge label={paid ? 'paid' : order.payment_status} tone={paid ? 'green' : 'amber'} />
        </div>
      </div>
      <ul className="mt-4 space-y-1.5 text-sm">
        {order.items.map((it, i) => (
          <li key={i} className="flex justify-between gap-3">
            <span className="text-muted">
              {it.quantity}× {it.name}
              {it.gluten_free && <span className="text-xs"> · GF crust</span>}
              {it.toppings.length > 0 && (
                <span className="text-xs"> ({it.toppings.map((t) => t.name).join(', ')})</span>
              )}
              {it.deal_label && (
                <span className="block text-xs text-basil">{it.deal_label}</span>
              )}
            </span>
            <span>{formatPrice(it.line_total - it.discount)}</span>
          </li>
        ))}
      </ul>
      <dl className="mt-3 space-y-1 border-t border-line pt-3 text-sm">
        <div className="flex justify-between">
          <dt className="text-muted">Subtotal</dt>
          <dd>{formatPrice(order.subtotal)}</dd>
        </div>
        {order.discount > 0 && (
          <div className="flex justify-between text-basil">
            <dt>Deal savings</dt>
            <dd>−{formatPrice(order.discount)}</dd>
          </div>
        )}
        <div className="flex justify-between">
          <dt className="text-muted">Delivery</dt>
          <dd>{formatPrice(order.delivery_fee)}</dd>
        </div>
        <div className="mt-1 flex justify-between border-t border-line pt-2 text-base font-bold">
          <dt>Total</dt>
          <dd className="text-orange">{formatPrice(order.total)}</dd>
        </div>
      </dl>
    </div>
  )
}

export default function Orders() {
  const { user, loading: authLoading } = useAuth()
  const location = useLocation()
  const justPlaced = (location.state as { justPlaced?: string } | null)?.justPlaced
  const { data: orders, loading, error } = useFetch(() => api.myOrders(), [])

  if (authLoading) return null
  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <h1 className="font-display text-2xl font-bold">Sign in to see your orders</h1>
        <Link to="/login?next=/orders" className="btn-primary mt-6 inline-block rounded-full px-6 py-3 font-semibold">
          Sign in
        </Link>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="font-display text-3xl font-bold">Your orders</h1>

      {justPlaced && (
        <div className="mt-6 rounded-xl bg-basil/10 px-4 py-3 text-basil">
          🎉 Order #{justPlaced} placed! We're firing up the oven.
        </div>
      )}

      {error && <ErrorBox message={error} />}
      {loading && <Spinner />}

      {!loading && orders && (
        orders.length === 0 ? (
          <div className="py-16 text-center text-muted">
            <p>No orders yet.</p>
            <Link to="/menu" className="btn-primary mt-4 inline-block rounded-full px-6 py-3 font-semibold">
              Start an order
            </Link>
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            {orders.map((o) => (
              <OrderCard key={o.id} order={o} />
            ))}
          </div>
        )
      )}
    </div>
  )
}
