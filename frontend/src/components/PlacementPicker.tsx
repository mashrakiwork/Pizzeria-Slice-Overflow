import { PLACEMENTS, type Placement } from '../lib/toppingVisuals'

// A tiny circle glyph that fills the selected region, mirroring the layout ref.
function RegionIcon({ region, active }: { region: Placement; active: boolean }) {
  const fill = active ? 'var(--color-charcoal)' : 'var(--color-muted)'
  const dim = active ? 'var(--color-charcoal)' : 'var(--color-line)'
  const half = (d: string) => <path d={d} fill={fill} />
  return (
    <svg viewBox="0 0 20 20" width="16" height="16">
      <circle cx="10" cy="10" r="9" fill={region === 'whole' ? fill : dim} />
      {region === 'left' && half('M10 1 A9 9 0 0 0 10 19 Z')}
      {region === 'right' && half('M10 1 A9 9 0 0 1 10 19 Z')}
      {region === 'tl' && half('M10 10 L10 1 A9 9 0 0 0 1 10 Z')}
      {region === 'tr' && half('M10 10 L10 1 A9 9 0 0 1 19 10 Z')}
      {region === 'bl' && half('M10 10 L1 10 A9 9 0 0 0 10 19 Z')}
      {region === 'br' && half('M10 10 L19 10 A9 9 0 0 1 10 19 Z')}
    </svg>
  )
}

export default function PlacementPicker({
  value,
  onChange,
}: {
  value: Placement
  onChange: (p: Placement) => void
}) {
  return (
    <div className="flex flex-wrap gap-1">
      {PLACEMENTS.map((p) => {
        const active = value === p.key
        return (
          <button
            key={p.key}
            type="button"
            title={p.label}
            onClick={() => onChange(p.key)}
            className={`grid h-8 w-8 place-items-center rounded-lg border transition-colors ${
              active ? 'border-orange bg-orange' : 'border-line bg-raise hover:border-muted'
            }`}
          >
            <RegionIcon region={p.key} active={active} />
          </button>
        )
      })}
    </div>
  )
}
