import { Link } from 'react-router-dom'
import { formatCountdown, formatDaypart, formatPrice, formatThreshold } from '../lib/format'
import type { Deal } from '../lib/types'
import { useCountdown } from '../lib/useCountdown'
import Chip from './Chip'

export default function DealCard({ deal }: { deal: Deal }) {
  const remaining = useCountdown(deal.seconds_remaining)

  // The server sends daypart hours in UTC. Render them in the visitor's own
  // timezone, so "open until 15:00" means 15:00 on *their* clock.
  const daypart =
    deal.daypart_start_hour !== null && deal.daypart_end_hour !== null
      ? formatDaypart(deal.daypart_start_hour, deal.daypart_end_hour)
      : null

  return (
    <article className="card hover-lift group flex h-full flex-col overflow-hidden">
      <div className="relative aspect-[16/10] overflow-hidden bg-raise">
        <img
          src={deal.image_url}
          alt={deal.title}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-110"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
        <span className="animate-glow absolute right-3 top-3 rounded-full bg-gradient-to-br from-flame to-ember px-3 py-1 text-sm font-extrabold text-white shadow-glow">
          −{deal.discount_percent}%
        </span>
        {remaining !== null && (
          <span className="tabular absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-charcoal/80 px-2.5 py-1 text-xs font-semibold text-cream backdrop-blur-sm">
            ⏳ {formatCountdown(remaining)} left
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <h3 className="font-display text-base font-bold text-cream sm:text-lg">{deal.title}</h3>
        <p className="mt-1.5 flex-1 text-sm leading-relaxed text-muted line-clamp-2">
          {deal.description}
        </p>

        {/* What the offer asks for in return. Without this the discount looks
         * like it applies to everything, which is exactly the confusion. */}
        {(deal.min_subtotal !== null || deal.min_quantity !== null || daypart) && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {deal.min_quantity !== null && (
              <Chip tone="flame" active={false} size="xs">
                🍕 {deal.min_quantity} or more
              </Chip>
            )}
            {deal.min_subtotal !== null && (
              <Chip tone="flame" active={false} size="xs">
                🧾 Orders over {formatThreshold(deal.min_subtotal)}
              </Chip>
            )}
            {daypart && (
              <Chip tone="flame" active={false} size="xs">
                🕑 {daypart}
              </Chip>
            )}
          </div>
        )}

        {deal.product && (
          <div className="tabular mt-3 flex items-baseline gap-2">
            <span className="text-lg font-bold text-flame">
              {formatPrice(deal.product.discounted_price)}
            </span>
            <span className="text-sm text-muted line-through">
              {formatPrice(deal.product.base_price)}
            </span>
          </div>
        )}

        <Link
          to={deal.product ? `/builder?base=${deal.product.slug}` : '/menu'}
          className="btn btn-primary shine mt-4 w-full px-4 py-2.5 text-sm"
        >
          {deal.product ? 'Build this one' : 'Browse the menu'}
        </Link>
      </div>
    </article>
  )
}
