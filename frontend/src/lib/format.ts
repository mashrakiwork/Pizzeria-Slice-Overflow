/**
 * Formatting helpers that do not involve money.
 *
 * Prices deliberately live in `money.tsx` instead, behind a hook. A bare
 * `formatPrice(9.9)` cannot know which currency the reader chose or which
 * locale to write it in, and a module-level `Intl.NumberFormat` pinned to
 * en-US and USD was exactly the thing that made shekel support impossible.
 *
 * Everything here takes the active locale as an argument for the same reason:
 * a time or a date written in the wrong locale is as wrong as a price in the
 * wrong currency, it is just harder to notice.
 */

/**
 * Renders one "value + unit" pair, e.g. 3 and 'h' to "3h" or "3 שע׳".
 *
 * A function rather than a table of four fixed strings, because Hebrew
 * inflects: one day is "יום", two is "יומיים", and only three or more take
 * "{{count}} ימים". A fixed string produced "1 ימים", which is wrong in the
 * same way "1 days" is. Handing the phrasing back to the caller lets i18next
 * pick the plural form with `Intl.PluralRules`.
 *
 * Not `Intl.DurationFormat`: still too new to depend on. Not
 * `RelativeTimeFormat` either, which phrases a distance from now ("in 3
 * hours") rather than a length of time.
 */
export type UnitFormatter = (value: number, unit: 'd' | 'h' | 'm' | 's') => string

const PLAIN: UnitFormatter = (value, unit) => `${value}${unit}`

/** Format seconds as a compact "2d 4h", "3h 12m", or "8m 5s" countdown label.
 *
 *  Only the two largest non-zero units are shown: a countdown is glanced at,
 *  and "2d 4h 11m 6s" is harder to read at a glance than "2d 4h". */
export function formatCountdown(totalSeconds: number, unit: UnitFormatter = PLAIN): string {
  const s = Math.max(0, Math.floor(totalSeconds))
  const days = Math.floor(s / 86400)
  const hours = Math.floor((s % 86400) / 3600)
  const minutes = Math.floor((s % 3600) / 60)
  const seconds = s % 60

  if (days > 0) return `${unit(days, 'd')} ${unit(hours, 'h')}`
  if (hours > 0) return `${unit(hours, 'h')} ${unit(minutes, 'm')}`
  if (minutes > 0) return `${unit(minutes, 'm')} ${unit(seconds, 's')}`
  return unit(seconds, 's')
}

/** Format seconds as a stopwatch: "04:31", or "1:02:07" past an hour. */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds))
  const hours = Math.floor(s / 3600)
  const minutes = Math.floor((s % 3600) / 60)
  const seconds = s % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`
}

/** A wall-clock time, e.g. "7:45 PM" or "19:45" depending on the locale. */
export function formatTime(iso: string, locale: string): string {
  return new Date(iso).toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' })
}

/** A date and time, for order history. */
export function formatDateTime(iso: string, locale: string): string {
  return new Date(iso).toLocaleString(locale, {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  })
}

/**
 * Render a deal's hours-of-day window in the viewer's own timezone.
 *
 * The server stores dayparts as UTC hours because a restaurant's "happy hour"
 * has to mean one fixed instant for everyone. Converting here is what turns it
 * back into a time the reader recognises on their own clock.
 *
 * The separator is an en dash with normal spaces rather than a directional
 * character: in a right-to-left paragraph the browser reorders the two times
 * on its own, and a range written with anything fancier ends up rendering
 * backwards.
 */
export function formatDaypart(startHourUtc: number, endHourUtc: number, locale: string): string {
  const local = (utcHour: number) => {
    const d = new Date()
    d.setUTCHours(utcHour, 0, 0, 0)
    return d.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' })
  }
  return `${local(startHourUtc)} – ${local(endHourUtc)}`
}
