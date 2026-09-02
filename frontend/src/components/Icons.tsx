// Line icons, drawn inline so there is no icon-font request and each one
// inherits currentColor. All on a 24x24 grid with a 1.8 stroke, which is what
// keeps them looking like one set.
//
// `size` is given in the same numbers a designer would use, but it renders as
// rem: an SVG width/height attribute is a raw pixel count otherwise, so icons
// would stay put while every label around them grew with the reader's font
// size or the display's resolution.

import { MIRROR_IN_RTL } from '../lib/i18n'

type Props = { className?: string; size?: number; filled?: boolean }

/** Design-time pixels to a resolution-independent length. */
const rem = (px: number) => `${px / 16}rem`

function Svg({ children, className = '', size = 22 }: Props & { children: React.ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={rem(size)}
      height={rem(size)}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

export const HomeIcon = (p: Props) => (
  <Svg {...p}>
    <path d="M3 10.5 12 3l9 7.5" />
    <path d="M5.5 9.5V20a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V9.5" />
    <path d="M9.5 21v-6h5v6" />
  </Svg>
)

export const MenuBookIcon = (p: Props) => (
  <Svg {...p}>
    <path d="M4 4.5h5a3 3 0 0 1 3 3V21a2.5 2.5 0 0 0-2.5-2.5H4Z" />
    <path d="M20 4.5h-5a3 3 0 0 0-3 3V21a2.5 2.5 0 0 1 2.5-2.5H20Z" />
  </Svg>
)

export const TagIcon = (p: Props) => (
  <Svg {...p}>
    <path d="M3.5 12.6V4.8a1.3 1.3 0 0 1 1.3-1.3h7.8a1.3 1.3 0 0 1 .9.4l7.3 7.3a1.3 1.3 0 0 1 0 1.8l-7.8 7.8a1.3 1.3 0 0 1-1.8 0L3.9 13.5a1.3 1.3 0 0 1-.4-.9Z" />
    <circle cx="8" cy="8" r="1.4" />
  </Svg>
)

export const CartIcon = (p: Props) => (
  <Svg {...p}>
    <path d="M2.5 3.5h2.2l2.3 11.2a1.6 1.6 0 0 0 1.6 1.3h8.6a1.6 1.6 0 0 0 1.6-1.2l1.7-6.8H5.6" />
    <circle cx="9.5" cy="20" r="1.3" />
    <circle cx="17.5" cy="20" r="1.3" />
  </Svg>
)

export const UserIcon = (p: Props) => (
  <Svg {...p}>
    <circle cx="12" cy="8" r="3.6" />
    <path d="M4.5 20.5a7.5 7.5 0 0 1 15 0" />
  </Svg>
)

export const SearchIcon = (p: Props) => (
  <Svg {...p}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="m16 16 4.5 4.5" />
  </Svg>
)

export const CloseIcon = (p: Props) => (
  <Svg {...p}>
    <path d="M6 6 18 18M18 6 6 18" />
  </Svg>
)

export const BurgerIcon = (p: Props) => (
  <Svg {...p}>
    <path d="M4 7h16M4 12h16M4 17h16" />
  </Svg>
)

export const CheckIcon = (p: Props) => (
  <Svg {...p}>
    <path d="m4.5 12.5 5 5 10-11" />
  </Svg>
)

/**
 * Chevron, pointing the way the reader is going.
 *
 * The mirroring is baked in rather than left to each call site: this glyph
 * means "onward", and onward is leftward in Hebrew. Combines correctly with
 * `rotate-180` for a "back" chevron, which then points the other way in both
 * languages, still meaning back.
 */
export const ChevronIcon = ({ className = '', ...p }: Props) => (
  <Svg {...p} className={`${MIRROR_IN_RTL} ${className}`}>
    <path d="m9 5 7 7-7 7" />
  </Svg>
)

/** A plain arrow, for "back" links. Mirrors, for the same reason. */
export const ArrowBackIcon = ({ className = '', ...p }: Props) => (
  <Svg {...p} className={`${MIRROR_IN_RTL} ${className}`}>
    <path d="M19 12H5" />
    <path d="m11 6-6 6 6 6" />
  </Svg>
)

export const GlobeIcon = (p: Props) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18" />
    {/* The meridians are what read as "globe" rather than "clock" at 18px. */}
    <path d="M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18Z" />
  </Svg>
)

export const TicketIcon = (p: Props) => (
  <Svg {...p}>
    <path d="M4 8V6a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v2a2 2 0 0 0 0 8v2a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-2a2 2 0 0 0 0-8Z" />
    <path d="M14 5v2M14 11v2M14 17v2" strokeDasharray="0.1 3.5" />
  </Svg>
)

export const ClockIcon = (p: Props) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7v5.2l3.2 2" />
  </Svg>
)

export const FlameIcon = (p: Props) => (
  <Svg {...p}>
    <path d="M12 2.8s5.5 4 5.5 9.4a5.5 5.5 0 0 1-11 0c0-2 1-3.6 1-3.6s.6 1.6 1.9 2C9.4 8.2 12 6.6 12 2.8Z" />
  </Svg>
)

/**
 * The delivery rider that rides the tracker on the order page. Drawn facing right, mirrored under RTL so it always
 * faces the way it is travelling - the tracker runs the reader's way, and a
 * rider riding backwards up its own progress bar is the first thing anyone
 * notices on a Hebrew page.
 */
export const ScooterIcon = ({ className = '', size = 30 }: Props) => (
  <svg
    viewBox="0 0 48 32"
    width={rem(size)}
    height={rem(size * (32 / 48))}
    className={`${MIRROR_IN_RTL} ${className}`}
    aria-hidden="true"
  >
    {/* Body */}
    <path d="M12 22h18l4-11h4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M30 11h5l2 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    {/* Delivery box */}
    <rect x="6" y="8" width="11" height="9" rx="2" fill="currentColor" opacity="0.9" />
    <circle cx="11.5" cy="12.5" r="2" fill="#0b0908" />
    {/* Wheels */}
    <circle cx="12" cy="25" r="4.5" fill="none" stroke="currentColor" strokeWidth="2.4" />
    <circle cx="37" cy="25" r="4.5" fill="none" stroke="currentColor" strokeWidth="2.4" />
  </svg>
)


/**
 * Brand marks for the social sign-in buttons.
 *
 * These are the providers' own glyphs, not line icons, so they do not go
 * through Svg: a stroked approximation of the Google G is instantly wrong to
 * anyone who has seen the real one, and both companies' brand guidelines
 * require the actual mark on a sign-in button.
 */
export const GoogleIcon = ({ size = 18 }: { size?: number }) => (
  <svg width={rem(size)} height={rem(size)} viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.06 12.25c0-.85-.08-1.67-.22-2.45H12v4.63h6.2a5.3 5.3 0 0 1-2.3 3.48v2.89h3.72c2.18-2 3.44-4.96 3.44-8.55Z"
    />
    <path
      fill="#34A853"
      d="M12 23.5c3.1 0 5.71-1.03 7.62-2.79l-3.72-2.89c-1.03.69-2.35 1.1-3.9 1.1-3 0-5.54-2.02-6.45-4.75H1.7v2.98A11.5 11.5 0 0 0 12 23.5Z"
    />
    <path
      fill="#FBBC05"
      d="M5.55 14.17a6.9 6.9 0 0 1 0-4.34V6.85H1.7a11.5 11.5 0 0 0 0 10.3l3.85-2.98Z"
    />
    <path
      fill="#EA4335"
      d="M12 5.08c1.69 0 3.2.58 4.4 1.72l3.29-3.29C17.71 1.63 15.1.5 12 .5A11.5 11.5 0 0 0 1.7 6.85l3.85 2.98C6.46 7.1 9 5.08 12 5.08Z"
    />
  </svg>
)

export const AppleIcon = ({ size = 18 }: { size?: number }) => (
  <svg width={rem(size)} height={rem(size)} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M16.36 12.68c.02 2.6 2.28 3.47 2.3 3.48-.02.06-.36 1.24-1.19 2.45-.72 1.05-1.47 2.1-2.65 2.12-1.16.02-1.53-.69-2.85-.69-1.32 0-1.74.67-2.83.71-1.14.04-2.01-1.13-2.73-2.18-1.48-2.14-2.6-6.05-1.09-8.69.75-1.31 2.1-2.14 3.56-2.16 1.11-.02 2.17.75 2.85.75.68 0 1.96-.93 3.31-.79.56.02 2.14.23 3.16 1.71-.08.05-1.88 1.1-1.86 3.29ZM14.2 4.6c.6-.73 1.01-1.75.9-2.76-.87.04-1.92.58-2.54 1.31-.56.65-1.05 1.69-.92 2.68.97.08 1.96-.49 2.56-1.23Z" />
  </svg>
)
