import { useEffect, useState } from 'react'

/** Counts down from an initial number of seconds, ticking every second.
 *  Returns the remaining seconds (floored at 0). */
export function useCountdown(initialSeconds: number | null): number | null {
  const [remaining, setRemaining] = useState(initialSeconds)

  useEffect(() => {
    setRemaining(initialSeconds)
    if (initialSeconds === null) return
    const id = setInterval(() => {
      setRemaining((r) => (r === null ? null : Math.max(0, r - 1)))
    }, 1000)
    return () => clearInterval(id)
  }, [initialSeconds])

  return remaining
}
