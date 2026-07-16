// SliceOverflow wordmark — an inline SVG pizza slice + the two-tone name.
// Self-contained (no image asset), scales crisply, and inherits currentColor.

export default function Logo({ className = '' }: { className?: string }) {
  return (
    <span className={`flex items-center gap-2.5 ${className}`}>
      <svg
        viewBox="0 0 32 32"
        className="h-8 w-8 shrink-0"
        aria-hidden="true"
        role="presentation"
      >
        {/* cheese body of the slice */}
        <path d="M16 2 L28.5 26.5 Q16 31 3.5 26.5 Z" fill="#f5b731" />
        {/* baked crust band */}
        <path d="M3.5 26.5 Q16 31 28.5 26.5 L27.2 23.4 Q16 27.6 4.8 23.4 Z" fill="#d98a3d" />
        {/* pepperoni */}
        <circle cx="16" cy="13" r="2.3" fill="#e0473f" />
        <circle cx="10.5" cy="20.5" r="2" fill="#e0473f" />
        <circle cx="21" cy="20.5" r="2" fill="#e0473f" />
      </svg>
      <span className="font-display text-xl font-extrabold tracking-tight text-cream">
        Slice<span className="text-orange">Overflow</span>
      </span>
    </span>
  )
}
