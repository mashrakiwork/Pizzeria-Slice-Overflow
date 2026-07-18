import { useEffect, useRef, useState, type ReactNode } from 'react'

// Fades + lifts its children into view the first time they scroll onscreen.
// Pairs with the `.reveal` / `.is-visible` CSS. `delay` staggers siblings.
export default function Reveal({
  children,
  delay = 0,
  className = '',
}: {
  children: ReactNode
  delay?: number
  className?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [shown, setShown] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            setShown(true)
            io.disconnect()
          }
        }
      },
      // Positive bottom margin pre-reveals content sitting just below the fold,
      // so the next row is already visible on load (a cue that there's more to
      // scroll to) while deeper rows still animate in as you scroll.
      { threshold: 0, rootMargin: '0px 0px 35% 0px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  return (
    <div
      ref={ref}
      className={`reveal ${shown ? 'is-visible' : ''} ${className}`}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </div>
  )
}
