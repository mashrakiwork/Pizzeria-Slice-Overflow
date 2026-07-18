import { Link } from 'react-router-dom'
import { formatCountdown, formatPrice } from '../lib/format'
import type { Deal } from '../lib/types'
import { useCountdown } from '../lib/useCountdown'

export default function DealCard({ deal }: { deal: Deal }) {
  const remaining = useCountdown(deal.seconds_remaining)

  return (
    <div className="group hover-lift relative flex h-full flex-col overflow-hidden rounded-2xl bg-surface shadow-warm ring-1 ring-line hover:ring-orange/40">
      <div className="relative aspect-[4/3] overflow-hidden bg-raise sm:aspect-[16/9]">
        <img
          src={deal.image_url}
          alt={deal.title}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-110"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
        <span className="animate-glow absolute right-3 top-3 rounded-full bg-amber px-3 py-1 text-sm font-bold text-charcoal shadow-glow">
          −{deal.discount_percent}%
        </span>
      </div>
      <div className="flex flex-1 flex-col p-3 sm:p-4">
        <h3 className="font-display text-base font-bold text-cream sm:text-lg">{deal.title}</h3>
        <p className="mt-1 flex-1 text-sm text-muted line-clamp-2 sm:line-clamp-none">{deal.description}</p>

        {deal.product && (
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-base font-bold text-orange sm:text-lg">
              {formatPrice(deal.product.discounted_price)}
            </span>
            <span className="text-sm text-muted line-through">
              {formatPrice(deal.product.base_price)}
            </span>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          {remaining !== null && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-raise px-3 py-1 text-xs font-semibold text-cream ring-1 ring-line">
              ⏳ {formatCountdown(remaining)}
            </span>
          )}
          <Link
            to={deal.product ? `/builder?base=${deal.product.slug}` : '/menu'}
            className="shine rounded-full bg-orange px-4 py-2 text-sm font-semibold text-charcoal transition-transform hover:scale-105"
          >
            Grab it
          </Link>
        </div>
      </div>
    </div>
  )
}
