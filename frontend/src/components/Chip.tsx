import type { ReactNode } from 'react'
import { CheckIcon } from './Icons'

// Every small pill in the app comes from here, so a colour can only ever mean
// one thing: basil = vegan, gold = gluten-free, flame = brand.
//
// A badge and a filter share that colour but not their treatment, because they
// are doing different jobs. A badge states a fact and should sit quietly on a
// card. A filter is a control with an on/off state, and that state has to be
// readable at a glance, so it FILLS when it is on. An earlier version styled
// both identically, which left "on" and "off" as a 10%-versus-20% tint of the
// same colour: technically different, practically invisible.

export type Tone = 'vegan' | 'gf' | 'flame' | 'neutral'

/** Static badge: a quiet tinted pill. */
const BADGE: Record<Tone, string> = {
  vegan: 'bg-basil/15 text-basil ring-basil/30',
  gf: 'bg-gold/15 text-gold ring-gold/30',
  flame: 'bg-flame/12 text-flame ring-flame/30',
  neutral: 'bg-raise text-muted ring-line',
}

/** The same badge, muted, used where a chip states a condition rather than a
 *  property, e.g. the unlock requirements on a deal. */
const BADGE_MUTED: Record<Tone, string> = {
  vegan: 'bg-basil/8 text-basil/75 ring-basil/20',
  gf: 'bg-gold/8 text-gold/75 ring-gold/20',
  flame: 'bg-flame/8 text-flame/85 ring-flame/25',
  neutral: 'bg-raise/60 text-muted ring-line/70',
}

/** Interactive filter: solid when on, outlined when off. Same hue either way,
 *  so it still matches the badge it selects for. */
const TOGGLE: Record<Tone, { on: string; off: string }> = {
  vegan: {
    on: 'bg-basil text-charcoal ring-basil shadow-[0_6px_20px_-8px_rgba(61,214,140,0.85)]',
    off: 'bg-transparent text-basil ring-basil/45 hover:bg-basil/12',
  },
  gf: {
    on: 'bg-gold text-charcoal ring-gold shadow-[0_6px_20px_-8px_rgba(255,176,32,0.85)]',
    off: 'bg-transparent text-gold ring-gold/45 hover:bg-gold/12',
  },
  flame: {
    on: 'bg-flame text-charcoal ring-flame shadow-glow',
    off: 'bg-transparent text-flame ring-flame/45 hover:bg-flame/12',
  },
  neutral: {
    on: 'bg-cream text-charcoal ring-cream',
    off: 'bg-transparent text-muted ring-line hover:text-cream',
  },
}

const PAD = {
  xs: 'px-2 py-0.5 text-xs',
  sm: 'px-3 py-1 text-xs sm:text-sm',
} as const

export default function Chip({
  children,
  tone = 'neutral',
  active = true,
  size = 'sm',
  title,
}: {
  children: ReactNode
  tone?: Tone
  /** False renders the muted variant, for conditions rather than properties. */
  active?: boolean
  size?: 'xs' | 'sm'
  title?: string
}) {
  return (
    <span
      title={title}
      className={`inline-flex items-center gap-1 rounded-full font-semibold ring-1 ${PAD[size]} ${
        active ? BADGE[tone] : BADGE_MUTED[tone]
      }`}
    >
      {children}
    </span>
  )
}

/** The interactive form: a real button that reads as on or off from across the
 *  room. Filled + ticked when on, outlined when off. */
export function ChipButton({
  children,
  tone = 'neutral',
  active,
  onClick,
  disabled,
  label,
}: {
  children: ReactNode
  tone?: Tone
  active: boolean
  onClick: () => void
  disabled?: boolean
  label?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      aria-label={label}
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold ring-1 transition-all ${
        PAD.sm
      } ${active ? TOGGLE[tone].on : TOGGLE[tone].off} ${
        disabled ? 'cursor-not-allowed opacity-60' : 'active:scale-95'
      }`}
    >
      {/* The tick is the part that survives being looked at quickly, and it
        * carries the state for anyone who cannot separate the two fills. */}
      {active && <CheckIcon size={14} className="-ml-0.5 shrink-0" />}
      {children}
    </button>
  )
}
