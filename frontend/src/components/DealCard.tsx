import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { formatCountdown, formatDaypart } from '../lib/format'
import { useLocale } from '../lib/i18n'
import { useMoney } from '../lib/money'
import type { Deal } from '../lib/types'
import { useCountdown } from '../lib/useCountdown'
import Chip from './Chip'

export default function DealCard({ deal }: { deal: Deal }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { format, formatThreshold, formatPercent } = useMoney()
  const remaining = useCountdown(deal.seconds_remaining)

  // The server sends daypart hours in UTC. Render them in the visitor's own
  // timezone, so "open until 15:00" means 15:00 on *their* clock.
  const daypart =
    deal.daypart_start_hour !== null && deal.daypart_end_hour !== null
      ? formatDaypart(deal.daypart_start_hour, deal.daypart_end_hour, locale)
      : null

  // `!= null` on purpose, so an absent field is treated the same as an explicit
  // null. `!== null` let `undefined` through, which is how a chip reading
  // "3 pizzas or more" rendered with the number missing.
  const hasQuantity = deal.min_quantity != null
  const hasSubtotal = deal.min_subtotal != null
  const hasConditions = hasQuantity || hasSubtotal || daypart !== null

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
        {/* Solid, never animated. This badge is the offer, and a pulse that
          * fades it to half opacity leaves the number unreadable half the
          * time. A ring keeps it legible over busy food photography, which
          * is what the animation was really compensating for. */}
        <span className="absolute end-3 top-3 rounded-full bg-gradient-to-br from-flame to-ember px-3 py-1 text-sm font-extrabold text-white shadow-glow ring-1 ring-white/25">
          {formatPercent(-deal.discount_percent)}
        </span>
        {remaining !== null && (
          <span className="tabular absolute bottom-3 start-3 inline-flex items-center gap-1.5 rounded-full bg-charcoal/80 px-2.5 py-1 text-xs font-semibold text-cream backdrop-blur-sm">
            {t('deals.timeLeft', {
              time: formatCountdown(remaining, (value, unit) =>
                t(`units.${unit}`, { count: value }),
              ),
            })}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <h3 className="font-display text-base font-bold text-cream sm:text-lg">{deal.title}</h3>
        <p className="mt-1.5 line-clamp-2 flex-1 text-sm leading-relaxed text-muted">
          {deal.description}
        </p>

        {/* What the offer asks for in return. Without this the discount looks
         * like it applies to everything, which is exactly the confusion.
         *
         * Spelled out in words rather than an emoji plus a fragment: a chip
         * reading "3 or more" leaves the reader to guess three of what, and a
         * pizza glyph standing in for the noun is not an answer. */}
        {hasConditions && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {hasQuantity && (
              <Chip tone="flame" active={false} size="xs">
                {t('deals.minQuantity', { count: deal.min_quantity as number })}
              </Chip>
            )}
            {hasSubtotal && (
              <Chip tone="flame" active={false} size="xs">
                {t('deals.minSubtotal', {
                  amount: formatThreshold(deal.min_subtotal as number),
                })}
              </Chip>
            )}
            {daypart && (
              <Chip tone="flame" active={false} size="xs">
                {t('deals.daypart', { range: daypart })}
              </Chip>
            )}
          </div>
        )}

        {deal.product && (
          <div className="tabular mt-3 flex items-baseline gap-2">
            <span className="text-lg font-bold text-flame">
              {format(deal.product.discounted_price)}
            </span>
            <span className="text-sm text-muted line-through">
              {format(deal.product.base_price)}
            </span>
          </div>
        )}

        <Link
          to={deal.product ? `/builder?base=${deal.product.slug}` : '/menu'}
          className="btn btn-primary shine mt-4 w-full px-4 py-2.5 text-sm"
        >
          {deal.product ? t('deals.buildThis') : t('deals.browseMenu')}
        </Link>
      </div>
    </article>
  )
}
