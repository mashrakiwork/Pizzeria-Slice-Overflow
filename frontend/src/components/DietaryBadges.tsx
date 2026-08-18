import Chip from './Chip'

// Small pill badges marking an item as vegan and/or gluten-free. Used on menu
// cards and in the builder. For customizable pizzas, "gluten-free" means a
// gluten-free crust is available (chosen in the builder).
//
// These render through the shared Chip, so a badge and the matching menu filter
// are guaranteed to be the same green / the same gold.

export default function DietaryBadges({
  vegan,
  glutenFree,
  glutenFreeLabel = 'GF',
  className = '',
}: {
  vegan?: boolean
  glutenFree?: boolean
  glutenFreeLabel?: string
  className?: string
}) {
  if (!vegan && !glutenFree) return null
  return (
    <div className={`flex flex-wrap gap-1.5 ${className}`}>
      {vegan && (
        <Chip tone="vegan" size="xs" title="Vegan">
          🌱 Vegan
        </Chip>
      )}
      {glutenFree && (
        <Chip tone="gf" size="xs" title="Gluten-free">
          {glutenFreeLabel}
        </Chip>
      )}
    </div>
  )
}
