import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import PizzaCanvas from '../components/PizzaCanvas'
import PlacementPicker from '../components/PlacementPicker'
import ToppingSprite from '../components/ToppingSprite'
import { ErrorBox, Spinner } from '../components/StateBlocks'
import { api } from '../lib/api'
import { useCart } from '../lib/cart'
import { formatPrice } from '../lib/format'
import type { Topping, ToppingKind } from '../lib/types'
import { spriteFor, type Placement } from '../lib/toppingVisuals'
import { useFetch } from '../lib/useFetch'

const KIND_ORDER: { kind: ToppingKind; label: string }[] = [
  { kind: 'meat', label: 'Meats' },
  { kind: 'veggie', label: 'Veggies' },
  { kind: 'cheese', label: 'Cheeses' },
  { kind: 'sauce', label: 'Sauces' },
]

export default function Builder() {
  const [params] = useSearchParams()
  const slug = params.get('base') ?? ''
  const navigate = useNavigate()
  const { addItem } = useCart()

  const { data: product, loading: pLoading, error: pError } = useFetch(
    () => api.product(slug),
    [slug],
  )
  const { data: toppings, loading: tLoading } = useFetch(() => api.toppings(), [])

  // Map of selected topping id -> placement region.
  const [selected, setSelected] = useState<Map<number, Placement>>(new Map())
  const [quantity, setQuantity] = useState(1)

  useEffect(() => {
    if (product) setSelected(new Map(product.default_topping_ids.map((id) => [id, 'whole'])))
  }, [product])

  const byId = useMemo(() => new Map((toppings ?? []).map((t) => [t.id, t])), [toppings])
  const defaultIds = useMemo(() => new Set(product?.default_topping_ids ?? []), [product])

  const selectedList = useMemo(
    () =>
      [...selected.entries()]
        .map(([id, placement]) => {
          const t = byId.get(id)
          return t ? { topping: t, placement } : null
        })
        .filter((x): x is { topping: Topping; placement: Placement } => x !== null),
    [selected, byId],
  )

  if (!slug) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <div className="text-6xl">🍕</div>
        <h1 className="mt-4 font-display text-3xl font-bold">Start from a pizza</h1>
        <p className="mt-3 text-muted">Pick a pizza from the menu, then make it yours here.</p>
        <Link to="/menu" className="btn-primary mt-6 inline-block rounded-full px-6 py-3 font-semibold">
          Go to the menu
        </Link>
      </div>
    )
  }

  if (pLoading || tLoading) return <Spinner />
  if (pError || !product) return <ErrorBox message={pError ?? 'Pizza not found'} />

  const extraTotal = selectedList
    .filter(({ topping }) => !defaultIds.has(topping.id))
    .reduce((sum, { topping }) => sum + topping.price, 0)
  const unit = product.base_price + extraTotal
  const total = unit * quantity

  function toggle(id: number) {
    setSelected((prev) => {
      const next = new Map(prev)
      if (next.has(id)) next.delete(id)
      else next.set(id, 'whole')
      return next
    })
  }

  function setPlacement(id: number, placement: Placement) {
    setSelected((prev) => new Map(prev).set(id, placement))
  }

  function addToOrder() {
    addItem({
      slug: product!.slug,
      name: product!.name,
      imageUrl: product!.image_url,
      basePrice: product!.base_price,
      toppings: selectedList.map(({ topping, placement }) => ({
        id: topping.id,
        name: topping.name,
        price: defaultIds.has(topping.id) ? 0 : topping.price,
        placement,
      })),
      quantity,
    })
    navigate('/cart')
  }

  const canvasToppings = selectedList.map(({ topping, placement }) => ({
    id: topping.id,
    name: topping.name,
    placement,
  }))

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <Link to="/menu" className="text-sm text-muted hover:text-cream">
        ← Back to menu
      </Link>

      <div className="mt-4 grid gap-10 lg:grid-cols-2">
        {/* Pizza preview + summary */}
        <div className="lg:sticky lg:top-24 lg:self-start">
          <div className="warm-radial rounded-3xl border border-line bg-surface p-6">
            <PizzaCanvas toppings={canvasToppings} />
          </div>

          <h1 className="mt-6 font-display text-3xl font-bold">{product.name}</h1>
          <p className="mt-1 text-muted">{product.description}</p>

          <div className="mt-5 flex items-center gap-4">
            <div className="flex items-center gap-3 rounded-full border border-line bg-surface px-3 py-1.5">
              <button type="button" onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="text-lg font-bold text-muted hover:text-cream" aria-label="Decrease quantity">−</button>
              <span className="w-6 text-center font-semibold">{quantity}</span>
              <button type="button" onClick={() => setQuantity((q) => q + 1)}
                className="text-lg font-bold text-muted hover:text-cream" aria-label="Increase quantity">+</button>
            </div>
            <button type="button" onClick={addToOrder}
              className="btn-primary flex-1 rounded-full px-6 py-3 font-semibold">
              Add to order · {formatPrice(total)}
            </button>
          </div>
        </div>

        {/* Topping palette + placement */}
        <div>
          <h2 className="font-display text-2xl font-bold">Your toppings</h2>
          <p className="mt-1 text-sm text-muted">
            Base {formatPrice(product.base_price)} includes the toppings it comes with. Extras added:{' '}
            {formatPrice(extraTotal)}.
          </p>

          <div className="mt-6 space-y-6">
            {KIND_ORDER.map(({ kind, label }) => {
              const items = (toppings ?? []).filter((t) => t.kind === kind)
              if (items.length === 0) return null
              return (
                <div key={kind}>
                  <h3 className="text-sm font-semibold uppercase tracking-wider text-muted">{label}</h3>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {items.map((t) => {
                      const on = selected.has(t.id)
                      const isDefault = defaultIds.has(t.id)
                      return (
                        <button key={t.id} type="button" onClick={() => toggle(t.id)}
                          className={`flex items-center gap-2 rounded-full border px-3 py-2 text-sm font-medium transition-colors ${
                            on ? 'border-orange bg-orange/15 text-cream' : 'border-line bg-surface text-muted hover:text-cream'
                          }`}>
                          <ToppingSprite sprite={spriteFor(t.name)} size={22} />
                          {t.name}
                          {isDefault ? (
                            <span className="text-xs font-semibold text-basil">Included</span>
                          ) : (
                            <span className="text-xs text-muted">{formatPrice(t.price)}</span>
                          )}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>

          {/* Placement controls for the currently selected toppings */}
          {selectedList.length > 0 && (
            <div className="mt-8">
              <h3 className="font-display text-lg font-bold">Placement</h3>
              <p className="mt-1 text-sm text-muted">Choose where each topping goes.</p>
              <ul className="mt-3 space-y-2">
                {selectedList.map(({ topping, placement }) => (
                  <li key={topping.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface px-3 py-2">
                    <span className="flex items-center gap-2 text-sm font-medium">
                      <ToppingSprite sprite={spriteFor(topping.name)} size={22} />
                      {topping.name}
                    </span>
                    <PlacementPicker value={placement} onChange={(p) => setPlacement(topping.id, p)} />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
