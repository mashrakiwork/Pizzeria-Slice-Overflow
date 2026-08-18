// SliceOverflow wordmark.
//
// The mark is the 🍕 emoji rather than a drawn logo, a deliberate choice for a
// portfolio demo, which has no business inventing brand assets. It does mean the
// glyph is drawn by the platform, so it looks slightly different on Windows,
// macOS and Android. The wordmark beside it is what carries the identity.

export function LogoMark({ size = 26, className = '' }: { size?: number; className?: string }) {
  return (
    <span
      className={`inline-block leading-none ${className}`}
      style={{ fontSize: size }}
      role="img"
      aria-label="SliceOverflow"
    >
      🍕
    </span>
  )
}

export default function Logo({ className = '' }: { className?: string }) {
  return (
    <span className={`flex items-center gap-2.5 ${className}`}>
      <LogoMark className="shrink-0" />
      <span className="font-display text-[1.35rem] font-extrabold leading-none tracking-[-0.035em] text-cream">
        Slice<span className="text-flame">Overflow</span>
      </span>
    </span>
  )
}
