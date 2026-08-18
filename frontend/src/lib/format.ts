const currency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
})

export function formatPrice(value: number): string {
  return currency.format(value)
}

const wholeCurrency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})

/** A round threshold like "$45", used for deal minimums, where trailing cents
 *  read as a precise price rather than a bar to clear. */
export function formatThreshold(value: number): string {
  return wholeCurrency.format(value)
}

/** Format seconds as a compact "2d 4h", "3h 12m", or "8m 5s" countdown label. */
export function formatCountdown(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds))
  const days = Math.floor(s / 86400)
  const hours = Math.floor((s % 86400) / 3600)
  const minutes = Math.floor((s % 3600) / 60)
  const seconds = s % 60

  if (days > 0) return `${days}d ${hours}h`
  if (hours > 0) return `${hours}h ${minutes}m`
  if (minutes > 0) return `${minutes}m ${seconds}s`
  return `${seconds}s`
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

/** A wall-clock time, e.g. "7:45 PM". */
export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

/**
 * Render a deal's hours-of-day window in the viewer's own timezone.
 *
 * The server stores dayparts as UTC hours because a restaurant's "happy hour"
 * has to mean one fixed instant for everyone. Converting here is what turns it
 * back into a time the reader recognises on their own clock.
 */
export function formatDaypart(startHourUtc: number, endHourUtc: number): string {
  const local = (utcHour: number) => {
    const d = new Date()
    d.setUTCHours(utcHour, 0, 0, 0)
    return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  }
  return `${local(startHourUtc)} – ${local(endHourUtc)}`
}
