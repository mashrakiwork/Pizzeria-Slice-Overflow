// Small pill badges marking an item as vegan and/or gluten-free. Used on menu
// cards and in the builder. For customizable pizzas, "gluten-free" means a
// gluten-free crust is available (chosen in the builder).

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
        <span
          title="Vegan"
          className="inline-flex items-center gap-1 rounded-full bg-basil/15 px-2 py-0.5 text-xs font-semibold text-basil ring-1 ring-basil/30"
        >
          🌱 Vegan
        </span>
      )}
      {glutenFree && (
        <span
          title="Gluten-free"
          className="inline-flex items-center gap-1 rounded-full bg-amber/15 px-2 py-0.5 text-xs font-semibold text-amber ring-1 ring-amber/30"
        >
          {glutenFreeLabel}
        </span>
      )}
    </div>
  )
}
