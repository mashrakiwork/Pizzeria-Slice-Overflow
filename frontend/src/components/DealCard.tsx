import { Link } from 'react-router-dom'
import { formatCountdown, formatPrice } from '../lib/format'
import type { Deal } from '../lib/types'
import { useCountdown } from '../lib/useCountdown'

export default function DealCard({ deal }: { deal: Deal }) {
  const remaining = useCountdown(deal.seconds_remaining)

  return (
    <div className="relative flex flex-col overflow-hidden rounded-2xl bg-white shadow-warm ring-1 ring-crust-deep">
      <div className="relative aspect-[16/9] overflow-hidden bg-crust-deep">
        <img
          src={deal.image_url}
          alt={deal.title}
          loading="lazy"
          className="h-full w-full object-cover"
        />
        <span className="absolute right-3 top-3 rounded-full bg-amber px-3 py-1 text-sm font-bold text-charcoal shadow">
          −{deal.discount_percent}%
        </span>
        {deal.is_featured && (
          <span className="absolute left-3 top-3 rounded-full bg-tomato px-3 py-1 text-xs font-semibold text-white">
            ⭐ Featured
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="font-display text-lg font-bold">{deal.title}</h3>
        <p className="mt-1 flex-1 text-sm text-ink-soft">{deal.description}</p>

        {deal.product && (
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-lg font-bold text-tomato">
              {formatPrice(deal.product.discounted_price)}
            </span>
            <span className="text-sm text-ink-soft line-through">
              {formatPrice(deal.product.base_price)}
            </span>
          </div>
        )}

        <div className="mt-4 flex items-center justify-between">
          {remaining !== null && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-crust-deep px-3 py-1 text-xs font-semibold text-ink">
              ⏳ Ends in {formatCountdown(remaining)}
            </span>
          )}
          <Link
            to={deal.product ? `/builder?base=${deal.product.slug}` : '/menu'}
            className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-tomato"
          >
            Grab it
          </Link>
        </div>
      </div>
    </div>
  )
}
