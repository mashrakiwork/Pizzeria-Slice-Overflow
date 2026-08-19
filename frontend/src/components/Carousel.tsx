import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

// A horizontal, snap-scrolling row of cards with prev/next arrows. Shows 1 card
// on mobile, 2 on sm, 3 on lg, matching the old static grids, and lets the
// rest scroll. Arrows only appear when there's actually overflow, and each is
// disabled at its end of the track.
export default function Carousel({ children }: { children: ReactNode[] }) {
  const { t } = useTranslation()
  const trackRef = useRef<HTMLDivElement>(null)
  const [canPrev, setCanPrev] = useState(false)
  const [canNext, setCanNext] = useState(false)

  const sync = useCallback(() => {
    const el = trackRef.current
    if (!el) return
    // In a right-to-left container scrollLeft starts at 0 and counts *down*
    // into negatives as you scroll toward the end. Comparing it against 0
    // directly is why an RTL carousel shows a disabled "previous" arrow the
    // whole way along. Distance travelled is the direction-neutral quantity.
    const travelled = Math.abs(el.scrollLeft)
    setCanPrev(travelled > 4)
    setCanNext(travelled + el.clientWidth < el.scrollWidth - 4)
  }, [])

  useEffect(() => {
    sync()
    const el = trackRef.current
    if (!el) return
    el.addEventListener('scroll', sync, { passive: true })
    window.addEventListener('resize', sync)
    return () => {
      el.removeEventListener('scroll', sync)
      window.removeEventListener('resize', sync)
    }
  }, [sync, children.length])

  // `dir` is intent (-1 previous, +1 next), not a screen direction. Under RTL
  // "next" is leftward, so the sign flips on the way out to scrollBy.
  const nudge = (dir: number) => {
    const el = trackRef.current
    if (!el) return
    const rtl = getComputedStyle(el).direction === 'rtl'
    el.scrollBy({ left: dir * (rtl ? -1 : 1) * el.clientWidth * 0.9, behavior: 'smooth' })
  }

  const scrollable = canPrev || canNext
  // Arrows live in the reserved side gutters (the track is inset via mx-*), so
  // they sit beside the cards rather than on top of them.
  // Arrows are hidden on mobile (swipe instead), so the two cards can use the
  // full width with no side gutters and no peek of the next card.
  const arrow =
    'group absolute top-1/2 z-10 hidden h-9 w-9 -translate-y-1/2 place-items-center rounded-full border border-line/70 bg-surface/80 text-muted shadow-lg backdrop-blur-md transition duration-200 hover:scale-105 hover:border-flame hover:bg-surface hover:text-flame active:scale-95 disabled:pointer-events-none disabled:opacity-0 sm:grid sm:h-11 sm:w-11'

  return (
    <div className="relative">
      {scrollable && (
        <button
          type="button"
          aria-label={t('a11y.scrollLeft')}
          onClick={() => nudge(-1)}
          disabled={!canPrev}
          className={`${arrow} start-0`}
        >
          <Chevron dir="left" />
        </button>
      )}

      <div
        ref={trackRef}
        className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 sm:mx-16 sm:gap-5"
      >
        {children.map((child, i) => (
          <div
            key={i}
            className="w-[calc((100%-0.75rem)/2)] shrink-0 snap-start sm:w-[calc((100%-1.25rem)/2)] lg:w-[calc((100%-2.5rem)/3)]"
          >
            {child}
          </div>
        ))}
      </div>

      {scrollable && (
        <button
          type="button"
          aria-label={t('a11y.scrollRight')}
          onClick={() => nudge(1)}
          disabled={!canNext}
          className={`${arrow} end-0`}
        >
          <Chevron dir="right" />
        </button>
      )}
    </div>
  )
}

function Chevron({ dir }: { dir: 'left' | 'right' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.25"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`transition-transform duration-200 group-hover:-translate-x-px group-active:translate-x-0 ${
        dir === 'right' ? 'rtl:-scale-x-100' : 'ltr:scale-x-100 rtl:-scale-x-100'
      }`}
      style={dir === 'right' ? { transform: 'scaleX(-1)' } : undefined}
      aria-hidden="true"
    >
      <path d="M15 5l-7 7 7 7" />
    </svg>
  )
}
