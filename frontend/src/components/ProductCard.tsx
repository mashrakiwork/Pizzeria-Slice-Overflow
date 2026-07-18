import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useCart } from '../lib/cart'
import { formatPrice } from '../lib/format'
import type { Product } from '../lib/types'
import DietaryBadges from './DietaryBadges'

export default function ProductCard({ product }: { product: Product }) {
  const { addItem } = useCart()
  const [added, setAdded] = useState(false)

  // For pizzas, the GF badge means "GF crust available" (chosen in the builder),
  // so only label non-customizable items as outright gluten-free here.
  const gfBadgeLabel = product.is_customizable ? 'GF available' : 'GF'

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
    setTimeout(() => setAdded(false), 1200)
  }

  return (
    <div className="group hover-lift flex h-full flex-col overflow-hidden rounded-2xl bg-surface shadow-warm ring-1 ring-line hover:ring-orange/40">
      <div className="relative aspect-square overflow-hidden bg-raise sm:aspect-[4/3]">
        <img
          src={product.image_url}
          alt={product.name}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-110"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
      </div>
      <div className="flex flex-1 flex-col p-3 sm:p-4">
        <h3 className="font-display text-base font-bold text-cream sm:text-lg">{product.name}</h3>
        <DietaryBadges
          vegan={product.is_vegan}
          glutenFree={product.is_gluten_free}
          glutenFreeLabel={gfBadgeLabel}
          className="mt-2"
        />
        <p className="mt-1 flex-1 text-sm text-muted line-clamp-2 sm:line-clamp-none">{product.description}</p>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <span className="text-base font-bold text-orange sm:text-lg">{formatPrice(product.base_price)}</span>
          {product.is_customizable ? (
            <Link
              to={`/builder?base=${product.slug}`}
              className="shine rounded-full bg-raise px-4 py-2 text-sm font-semibold text-cream ring-1 ring-line transition-colors hover:bg-orange hover:text-charcoal"
            >
              Select
            </Link>
          ) : (
            <button
              type="button"
              onClick={handleAdd}
              className="btn-primary rounded-full px-4 py-2 text-sm font-semibold"
            >
              {added ? '✓ Added' : 'Add +'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
