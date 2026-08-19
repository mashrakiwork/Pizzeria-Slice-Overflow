import { useTranslation } from 'react-i18next'
import { PLACEMENTS, type Placement } from '../lib/toppingVisuals'

// A tiny circle glyph showing where the topping goes. One fixed convention,
// independent of selection: DARK = covered by topping, CREAM = left clean. The
// orange button background (not the glyph) is what signals the active choice, so
// the meaning never inverts. A thin ring keeps the shape readable on the dark
// card, where an all-dark "whole" glyph would otherwise disappear.
function RegionIcon({ region }: { region: Placement }) {
  const TOPPING = 'var(--color-charcoal)' // dark = has topping
  const CLEAN = 'var(--color-cream)' // bright = clean
  const wedge = (d: string) => <path d={d} fill={TOPPING} />
  return (
    <svg viewBox="0 0 20 20" width="16" height="16">
      <circle
        cx="10"
        cy="10"
        r="9"
        fill={region === 'whole' ? TOPPING : CLEAN}
        stroke="var(--color-line)"
        strokeWidth="1"
      />
      {region === 'left' && wedge('M10 1 A9 9 0 0 0 10 19 Z')}
      {region === 'right' && wedge('M10 1 A9 9 0 0 1 10 19 Z')}
      {region === 'tl' && wedge('M10 10 L10 1 A9 9 0 0 0 1 10 Z')}
      {region === 'tr' && wedge('M10 10 L10 1 A9 9 0 0 1 19 10 Z')}
      {region === 'bl' && wedge('M10 10 L1 10 A9 9 0 0 0 10 19 Z')}
      {region === 'br' && wedge('M10 10 L19 10 A9 9 0 0 1 10 19 Z')}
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
  const { t } = useTranslation()
  return (
    <div className="flex flex-wrap gap-1">
      {PLACEMENTS.map((p) => {
        const active = value === p.key
        return (
          <button
            key={p.key}
            type="button"
            title={t(p.label)}
            onClick={() => onChange(p.key)}
            className={`grid h-8 w-8 place-items-center rounded-lg border transition-colors ${
              active ? 'border-flame bg-flame' : 'border-line bg-raise hover:border-muted'
            }`}
          >
            <RegionIcon region={p.key} />
          </button>
        )
      })}
    </div>
  )
}
