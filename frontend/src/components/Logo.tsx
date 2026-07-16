// SliceOverflow wordmark — the 🍕 emoji as the mark plus the two-tone name.

export default function Logo({ className = '' }: { className?: string }) {
  return (
    <span className={`flex items-center gap-2 ${className}`}>
      <span className="text-2xl leading-none">🍕</span>
      <span className="font-display text-xl font-extrabold tracking-tight text-cream">
        Slice<span className="text-orange">Overflow</span>
      </span>
    </span>
  )
}
