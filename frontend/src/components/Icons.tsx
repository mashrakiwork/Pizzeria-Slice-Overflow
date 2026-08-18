// Line icons, drawn inline so there is no icon-font request and each one
// inherits currentColor. All on a 24x24 grid with a 1.8 stroke, which is what
// keeps them looking like one set.
//
// `size` is given in the same numbers a designer would use, but it renders as
// rem: an SVG width/height attribute is a raw pixel count otherwise, so icons
// would stay put while every label around them grew with the reader's font
// size or the display's resolution.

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

export const ChevronIcon = (p: Props) => (
  <Svg {...p}>
    <path d="m9 5 7 7-7 7" />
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

/** The delivery rider that rides the tracker on the order page. */
export const ScooterIcon = ({ className = '', size = 30 }: Props) => (
  <svg
    viewBox="0 0 48 32"
    width={rem(size)}
    height={rem(size * (32 / 48))}
    className={className}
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
