import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { useCart } from '../lib/cart'
import { useMoney } from '../lib/money'
import type { Product } from '../lib/types'
import DietaryBadges from './DietaryBadges'

export default function ProductCard({ product }: { product: Product }) {
  const { t } = useTranslation()
  const { addItem } = useCart()
  const { format } = useMoney()
  const navigate = useNavigate()
  const [added, setAdded] = useState(false)

  // For pizzas, the GF badge means "GF crust available" (chosen in the builder),
  // so only label non-customizable items as outright gluten-free here.
  const gfBadgeLabel = product.is_customizable
    ? t('product.gfAvailable')
    : t('product.glutenFree')

  function handleAdd() {
    addItem({
      slug: product.slug,
      name: product.name,
      imageUrl: product.image_url,
      basePrice: product.base_price,
      categoryId: product.category_id,
      toppings: [],
      quantity: 1,
    })
    setAdded(true)
    setTimeout(() => setAdded(false), 1400)
  }

  // A pizza opens the builder, everything else drops straight in the cart.
  // Two different destinations, but one button style, the action sits in the
  // same place on every card so the grid scans as a single grid.
  const customizable = product.is_customizable

  return (
    <article className="card hover-lift group flex h-full flex-col overflow-hidden">
      <div className="relative aspect-[4/3] overflow-hidden bg-raise">
        <img
          src={product.image_url}
          alt={product.name}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-110"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
        <span className="tabular absolute bottom-2 start-2 rounded-full bg-charcoal/80 px-2.5 py-1 text-sm font-bold text-flame backdrop-blur-sm sm:bottom-3 sm:start-3 sm:text-base">
          {format(product.base_price)}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-3 sm:p-4">
        <h3 className="font-display text-base font-bold text-cream sm:text-lg">{product.name}</h3>
        <DietaryBadges
          vegan={product.is_vegan}
          glutenFree={product.is_gluten_free}
          glutenFreeLabel={gfBadgeLabel}
          className="mt-2"
        />
        <p className="mt-2 flex-1 text-sm leading-relaxed text-muted line-clamp-2">
          {product.description}
        </p>

        <button
          type="button"
          onClick={customizable ? () => navigate(`/builder?base=${product.slug}`) : handleAdd}
          className="btn btn-primary shine mt-4 w-full px-4 py-2.5 text-sm"
        >
          {customizable
            ? t('product.customize')
            : added
              ? `✓ ${t('product.added')}`
              : t('product.addToCart')}
        </button>
      </div>
    </article>
  )
}
