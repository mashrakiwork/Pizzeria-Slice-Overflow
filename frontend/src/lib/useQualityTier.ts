import { useEffect, useRef, useState } from 'react'

/**
 * How much visual work this device should be asked to do.
 *
 *   high, full 3D scene, toppings, steam, contact shadows
 *   medium, the same scene with the cheap parts of it (no particles, no
 *            blur-heavy shadows, fewer toppings)
 *   low, no scrubbing, no 3D: one composed still frame
 *
 * Picked from what the browser will tell us up front, then *corrected by
 * measurement*, because the static hints are only a guess: `deviceMemory` is
 * coarse and capped at 8, `hardwareConcurrency` says nothing about the GPU, and
 * neither knows the machine is currently on battery or driving a 4K panel. So
 * we start at the guess and let a frame-time probe demote us if the guess was
 * optimistic. We never promote, a device that struggled once is not asked to
 * try again mid-scroll.
 */
export type Tier = 'high' | 'medium' | 'low'

const ORDER: Tier[] = ['low', 'medium', 'high']

function demote(tier: Tier): Tier {
  return ORDER[Math.max(0, ORDER.indexOf(tier) - 1)]
}

interface DeviceHints {
  deviceMemory?: number
  hardwareConcurrency?: number
}

function initialTier(): Tier {
  if (typeof window === 'undefined') return 'low'

  // An explicit request for less motion outranks every capability signal.
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 'low'

  const nav = navigator as Navigator & DeviceHints
  const memory = nav.deviceMemory ?? 8
  const cores = nav.hardwareConcurrency ?? 8

  if (memory <= 2 || cores <= 2) return 'low'
  if (memory <= 4 || cores <= 4) return 'medium'

  // Phones and tablets report healthy core counts but throttle hard and are
  // running the scene on a much denser display, so they start one step down.
  if (window.matchMedia('(pointer: coarse)').matches) return 'medium'

  return 'high'
}

/** Frames slower than this mean we are missing 60fps by enough to notice. */
const SLOW_FRAME_MS = 22
/** How many of the sampled frames have to be slow before we drop a tier. */
const SLOW_FRAME_RATIO = 0.25
const SAMPLE_FRAMES = 45

export function useQualityTier(): Tier {
  const [tier, setTier] = useState<Tier>(initialTier)
  // The probe runs at most once and costs at most one step. Re-probing after a
  // demotion would compound: a tab that is merely hidden reports slow frames
  // forever and would walk a perfectly capable machine all the way down to the
  // still frame.
  const probed = useRef(false)

  useEffect(() => {
    if (probed.current || tier === 'low') return

    let frames = 0
    let slow = 0
    let last = performance.now()
    let raf = 0

    const stop = () => {
      if (raf) cancelAnimationFrame(raf)
      raf = 0
    }

    const sample = (now: number) => {
      // A hidden or non-compositing tab produces arbitrarily long frames that
      // say nothing about the hardware. Throw the run away and try again when
      // the page is actually on screen.
      if (document.hidden) {
        frames = 0
        slow = 0
        last = now
        raf = requestAnimationFrame(sample)
        return
      }

      const delta = now - last
      last = now
      // The first frame after mount includes layout of the whole page, and a
      // frame longer than a second means the tab stalled for some other
      // reason. Neither says anything about how fast this device renders.
      if (frames > 0 && delta < 1000 && delta > SLOW_FRAME_MS) slow++

      if (++frames <= SAMPLE_FRAMES) {
        raf = requestAnimationFrame(sample)
        return
      }

      probed.current = true
      if (slow / SAMPLE_FRAMES > SLOW_FRAME_RATIO) setTier(demote)
    }

    raf = requestAnimationFrame(sample)
    return stop
  }, [tier])

  return tier
}

/** True on viewports where the scroll-scrubbed hero is worth its screen height. */
export function useIsDesktop(): boolean {
  const [desktop, setDesktop] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(min-width: 768px)').matches,
  )
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)')
    const onChange = () => setDesktop(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return desktop
}
