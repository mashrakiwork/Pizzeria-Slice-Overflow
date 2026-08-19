import { useTranslation } from 'react-i18next'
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
  const { t } = useTranslation()
  if (!vegan && !glutenFree) return null
  return (
    <div className={`flex flex-wrap gap-1.5 ${className}`}>
      {vegan && (
        <Chip tone="vegan" size="xs" title={t('product.veganTitle')}>
          🌱 {t('product.vegan')}
        </Chip>
      )}
      {glutenFree && (
        <Chip tone="gf" size="xs" title={t('product.glutenFreeTitle')}>
          {glutenFreeLabel}
        </Chip>
      )}
    </div>
  )
}
