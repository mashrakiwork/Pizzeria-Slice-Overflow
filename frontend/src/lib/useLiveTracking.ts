import { useEffect, useState } from 'react'
import type { Tracking, TrackingStop } from './types'

/**
 * Keeps an order's tracker moving without re-asking the server every second.
 *
 * The API already sends every stop's timestamp, and the stage and the rider's
 * position are pure functions of those and the clock, the same functions the
 * backend runs in services/tracking.py. So we fetch once and recompute locally
 * on a 1s tick. Polling would put a request per second per open tab behind a
 * number that the client can work out for itself.
 *
 * The server stays authoritative: anything that actually changes the order
 * (rushing it) refetches, and the fresh payload replaces this estimate.
 */
export interface LiveTracking {
  stage: Tracking['stage']
  stops: TrackingStop[]
  /** The rider's position along the tracker, 0..1 (clamped at the door). */
  progress: number
  /** Time since the order was confirmed. Keeps counting past the promise. */
  elapsedSeconds: number
  /** Time until the ETA; 0 once it has passed. */
  secondsToEta: number
  delivered: boolean
  /** True once the promise has elapsed and the order still is not here. */
  overdue: boolean
}

function toMillis(stops: TrackingStop[]): number[] {
  return stops.map((s) => (s.at ? new Date(s.at).getTime() : 0))
}

export function computeLive(tracking: Tracking, now: number): LiveTracking {
  const times = toMillis(tracking.stops)
  const start = times[0]
  const end = times[times.length - 1]

  // Which stop we are at: the last one whose moment has passed.
  let index = 0
  for (let i = 0; i < times.length; i++) if (now >= times[i]) index = i

  // Each leg owns an equal third of the track however long it really takes,
  // so a 20-second handover and a 20-minute ride are both readable.
  let progress = 1
  for (let leg = 0; leg < times.length - 1; leg++) {
    if (now < times[leg + 1]) {
      const span = Math.max(1, times[leg + 1] - times[leg])
      progress = (leg + (now - times[leg]) / span) / (times.length - 1)
      break
    }
  }
  progress = Math.min(1, Math.max(0, progress))

  const promised = tracking.promised_at ? new Date(tracking.promised_at).getTime() : end
  const delivered = now >= end

  return {
    stage: tracking.stops[index].key,
    stops: tracking.stops.map((s, i) => ({
      ...s,
      reached: now >= times[i],
      current: i === index,
    })),
    progress,
    elapsedSeconds: Math.max(0, Math.round((now - start) / 1000)),
    secondsToEta: Math.max(0, Math.round((end - now) / 1000)),
    delivered,
    overdue: !delivered && now > promised,
  }
}

export function useLiveTracking(tracking: Tracking | null): LiveTracking | null {
  const [now, setNow] = useState(() => Date.now())

  const delivered = tracking !== null && now >= new Date(tracking.stops[3].at ?? 0).getTime()

  useEffect(() => {
    // Once it is at the door nothing changes again, so stop the timer rather
    // than re-rendering the page forever in a background tab.
    if (!tracking || delivered) return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [tracking, delivered])

  // A tab that was asleep comes back with a stale clock. Catch up immediately.
  useEffect(() => {
    const sync = () => setNow(Date.now())
    document.addEventListener('visibilitychange', sync)
    return () => document.removeEventListener('visibilitychange', sync)
  }, [])

  // Fresh data from the server can be up to a tick newer than our clock, which
  // would render the new payload against the old `now`.
  useEffect(() => setNow(Date.now()), [tracking])

  if (!tracking) return null
  return computeLive(tracking, now)
}
