import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'

// A horizontal, snap-scrolling row of cards with prev/next arrows. Shows 1 card
// on mobile, 2 on sm, 3 on lg — matching the old static grids — and lets the
// rest scroll. Arrows only appear when there's actually overflow, and each is
// disabled at its end of the track.
export default function Carousel({ children }: { children: ReactNode[] }) {
  const trackRef = useRef<HTMLDivElement>(null)
  const [canPrev, setCanPrev] = useState(false)
  const [canNext, setCanNext] = useState(false)

  const sync = useCallback(() => {
    const el = trackRef.current
    if (!el) return
    setCanPrev(el.scrollLeft > 4)
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 4)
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

  const nudge = (dir: number) => {
    const el = trackRef.current
    if (!el) return
    el.scrollBy({ left: dir * el.clientWidth * 0.9, behavior: 'smooth' })
  }

  const scrollable = canPrev || canNext
  // Arrows live in the reserved side gutters (the track is inset via mx-*), so
  // they sit beside the cards rather than on top of them.
  // Arrows are hidden on mobile (swipe instead), so the two cards can use the
  // full width with no side gutters and no peek of the next card.
  const arrow =
    'group absolute top-1/2 z-10 hidden h-9 w-9 -translate-y-1/2 place-items-center rounded-full border border-line/70 bg-surface/80 text-muted shadow-lg backdrop-blur-md transition duration-200 hover:scale-105 hover:border-orange hover:bg-surface hover:text-orange active:scale-95 disabled:pointer-events-none disabled:opacity-0 sm:grid sm:h-11 sm:w-11'

  return (
    <div className="relative">
      {scrollable && (
        <button
          type="button"
          aria-label="Scroll left"
          onClick={() => nudge(-1)}
          disabled={!canPrev}
          className={`${arrow} left-0`}
        >
          <Chevron dir="left" />
        </button>
      )}

      <div
        ref={trackRef}
        className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 sm:mx-16 sm:gap-6 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {children.map((child, i) => (
          <div
            key={i}
            className="w-[calc((100%-1rem)/2)] shrink-0 snap-start sm:w-[calc((100%-1.5rem)/2)] lg:w-[calc((100%-3rem)/3)]"
          >
            {child}
          </div>
        ))}
      </div>

      {scrollable && (
        <button
          type="button"
          aria-label="Scroll right"
          onClick={() => nudge(1)}
          disabled={!canNext}
          className={`${arrow} right-0`}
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
      className="transition-transform duration-200 group-hover:-translate-x-px group-active:translate-x-0"
      style={dir === 'right' ? { transform: 'scaleX(-1)' } : undefined}
      aria-hidden="true"
    >
      <path d="M15 5l-7 7 7 7" />
    </svg>
  )
}
