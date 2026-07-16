import { Link } from 'react-router-dom'
import { formatPrice } from '../lib/format'
import type { Product } from '../lib/types'

interface Props {
  product: Product
  onAdd?: (product: Product) => void
}

export default function ProductCard({ product, onAdd }: Props) {
  return (
    <div className="group flex flex-col overflow-hidden rounded-2xl bg-surface shadow-warm ring-1 ring-line transition-transform hover:-translate-y-1">
      <div className="relative aspect-[4/3] overflow-hidden bg-raise">
        <img
          src={product.image_url}
          alt={product.name}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        {product.is_customizable && (
          <span className="absolute left-3 top-3 rounded-full bg-basil px-3 py-1 text-xs font-semibold text-charcoal">
            Customizable
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="font-display text-lg font-bold text-cream">{product.name}</h3>
        <p className="mt-1 flex-1 text-sm text-muted">{product.description}</p>
        <div className="mt-4 flex items-center justify-between">
          <span className="text-lg font-bold text-orange">{formatPrice(product.base_price)}</span>
          {product.is_customizable ? (
            <Link
              to={`/builder?base=${product.slug}`}
              className="rounded-full bg-raise px-4 py-2 text-sm font-semibold text-cream ring-1 ring-line transition-colors hover:bg-orange hover:text-charcoal"
            >
              Customize
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => onAdd?.(product)}
              className="rounded-full bg-tomato px-4 py-2 text-sm font-semibold text-white transition-transform hover:scale-105"
            >
              Add +
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
