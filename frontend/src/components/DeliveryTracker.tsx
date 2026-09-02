import { CheckIcon, ScooterIcon } from './Icons'
import { useTranslation } from 'react-i18next'
import { alongTrack, useDirection, useLocale } from '../lib/i18n'
import { formatTime } from '../lib/format'
import type { LiveTracking } from '../lib/useLiveTracking'

/**
 * The road the order travels: four stops, with the rider riding between them.
 *
 * The rider's position comes straight from `progress`, so it can never
 * disagree with the checklist below it, and it stops at the door rather than
 * running off the end, even when the order is running late and the clock above
 * is still counting.
 */
export default function DeliveryTracker({ live }: { live: LiveTracking }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { rtl } = useDirection()
  const pct = live.progress * 100

  return (
    <div className="select-none">
      {/* --- the road --- */}
      <div className="relative h-16">
        {/* The rider. Rides above the road, flipping between a cruising and a
         * parked pose. Positioned a percentage of the way along the same track
         * the stops sit on, so it always lines up with them.
         *
         * Through alongTrack, not a bare `left`: `left` is the physical left
         * edge whichever way the page runs, while the road below fills from
         * `start-0`. On a Hebrew page that put the two in opposition and the
         * rider drove away from the fill instead of at the head of it. */}
        <div
          className="absolute bottom-6 transition-[inset-inline-start] duration-700 ease-linear"
          style={alongTrack(pct, rtl)}
        >
          <ScooterIcon
            size={38}
            className={`text-flame drop-shadow-[0_4px_10px_rgba(255,107,44,0.5)] ${
              live.delivered ? '' : 'animate-wobble'
            }`}
          />
        </div>

        {/* Road surface + the distance already covered. */}
        <div className="absolute inset-x-0 bottom-4 h-1.5 rounded-full bg-raise" />
        {/* A gradient takes a physical angle, so the direction has to be named
          * twice: the fill grows from `start-0`, and its colours have to run
          * the same way or the bright end sits at the wrong end of the road. */}
        <div
          className="absolute bottom-4 start-0 h-1.5 rounded-full bg-gradient-to-r from-flame to-ember transition-[width] duration-700 ease-linear rtl:bg-gradient-to-l"
          style={{ width: `${pct}%` }}
        />

        {/* Stops. Placed by the same percentage the rider uses, rather than
         * spaced by flexbox, so a marker's centre and the rider's centre are
         * the same point and they meet exactly. */}
        {live.stops.map((stop, i) => (
          <span
            key={stop.key}
            className={`absolute bottom-4 grid h-7 w-7 place-items-center rounded-full ring-4 ring-ink transition-colors ${
              stop.reached ? 'bg-flame text-charcoal' : 'bg-raise text-muted'
            }`}
            style={alongTrack((i / (live.stops.length - 1)) * 100, rtl, '50%')}
          >
            {stop.reached ? (
              <CheckIcon size={15} />
            ) : (
              <span className="h-2 w-2 rounded-full bg-muted" />
            )}
          </span>
        ))}
      </div>

      {/* --- the checklist --- */}
      <ol className="mt-4 space-y-3">
        {live.stops.map((stop) => (
          <li key={stop.key} className="flex items-start gap-3">
            <span
              className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${
                stop.current
                  ? 'bg-flame ring-4 ring-flame/20'
                  : stop.reached
                    ? 'bg-flame/60'
                    : 'bg-line'
              }`}
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <span
                  className={`text-sm font-semibold ${
                    stop.reached ? 'text-cream' : 'text-muted'
                  }`}
                >
                  {t(`tracking.stops.${stop.key}`)}
                </span>
                {stop.at && (
                  <span className="tabular text-xs text-muted">
                    {stop.reached
                      ? formatTime(stop.at, locale)
                      : t('tracking.estimated', { time: formatTime(stop.at, locale) })}
                  </span>
                )}
              </div>
              {stop.current && (
                <p className="mt-0.5 text-xs text-muted">
                  {t(`tracking.stops.${stop.key}Detail`)}
                </p>
              )}
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}
