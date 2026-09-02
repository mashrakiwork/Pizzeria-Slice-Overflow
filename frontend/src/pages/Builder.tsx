import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import BackLink from '../components/BackLink'
import PizzaCanvas from '../components/PizzaCanvas'
import PlacementPicker from '../components/PlacementPicker'
import ToppingSprite from '../components/ToppingSprite'
import { ChipButton } from '../components/Chip'
import DietaryBadges from '../components/DietaryBadges'
import { ErrorBox, Spinner } from '../components/StateBlocks'
import { api } from '../lib/api'
import { clearEditDraft, peekEditDraft, GF_SURCHARGE, useCart } from '../lib/cart'
import { useMoney } from '../lib/money'
import type { Topping, ToppingKind } from '../lib/types'
import { useTranslation } from 'react-i18next'
import { spriteFor, type Placement } from '../lib/toppingVisuals'
import { useApiData } from '../lib/useFetch'

const KIND_ORDER: { kind: ToppingKind; label: string }[] = [
  { kind: 'meat', label: 'builder.meats' },
  { kind: 'veggie', label: 'builder.veggies' },
  { kind: 'cheese', label: 'builder.cheeses' },
  { kind: 'sauce', label: 'builder.sauces' },
]

export default function Builder() {
  const { t: tr } = useTranslation()
  const { format, formatSigned } = useMoney()
  const [params] = useSearchParams()
  const slug = params.get('base') ?? ''
  const isEdit = params.get('edit') === '1'
  const navigate = useNavigate()
  const { addItem } = useCart()

  // The draft the cart parked when the customer pressed Edit, read once.
  //
  // Peeked, not consumed: peek does not clear, so StrictMode's double render
  // cannot swallow it, and the draft stays in sessionStorage so a refresh
  // mid-edit still finds it. It is cleared when the rebuilt pizza is re-added
  // (see addToOrder). Leaving it around after an abandoned edit is harmless: a
  // draft is only ever read under `edit=1`, which only the cart's Edit button
  // sets, and that button always re-stashes first, so a stale draft can never
  // be read before being overwritten.
  const editDraftRef = useRef<ReturnType<typeof peekEditDraft> | undefined>(undefined)
  if (editDraftRef.current === undefined) {
    editDraftRef.current = isEdit ? peekEditDraft(slug) : null
  }

  // useApiData, not useFetch: both payloads are translated server-side, so
  // switching language has to re-ask rather than re-render the English one.
  const { data: product, loading: pLoading, error: pError } = useApiData(
    () => api.product(slug),
    [slug],
  )
  const { data: toppings, loading: tLoading } = useApiData(() => api.toppings(), [])

  // Map of selected topping id -> placement region.
  const [selected, setSelected] = useState<Map<number, Placement>>(new Map())
  const [quantity, setQuantity] = useState(1)
  // Dietary mode. A vegan base pizza forces vegan mode on (it can't take
  // non-vegan toppings). Gluten-free adds a crust surcharge.
  const [vegan, setVegan] = useState(false)
  const [glutenFree, setGlutenFree] = useState(false)
  const veganLocked = product?.is_vegan ?? false
  const gfAvailable = product?.is_gluten_free ?? false

  // Which pizza the selection below was built for. Guards the effect against
  // re-running when the *same* pizza comes back in another language: that is a
  // new object, and re-initialising from it would silently throw away every
  // topping the customer had chosen just because they switched to Hebrew.
  const builtFor = useRef<string | null>(null)

  useEffect(() => {
    if (!product || builtFor.current === product.slug) return
    builtFor.current = product.slug
    const draft = editDraftRef.current
    if (draft) {
      // Rebuild the pizza exactly as it was in the cart. Every restored
      // topping was valid when the line was created, so the diet-cleanup
      // effect below has nothing to strip.
      setSelected(new Map(draft.toppings.map((t) => [t.id, t.placement])))
      setGlutenFree(draft.glutenFree)
      setQuantity(draft.quantity)
    } else {
      setSelected(new Map(product.default_topping_ids.map((id) => [id, 'whole'])))
      setGlutenFree(false)
    }
    // A vegan base still forces vegan mode on. The vegan *toggle* is not stored
    // in the draft because the selected toppings already encode the choice, and
    // the toggle only constrains what can be added next.
    setVegan(product.is_vegan)
  }, [product])

  const byId = useMemo(() => new Map((toppings ?? []).map((t) => [t.id, t])), [toppings])
  const defaultIds = useMemo(() => new Set(product?.default_topping_ids ?? []), [product])

  const disallows = (t: Topping) =>
    (vegan && !t.is_vegan) || (glutenFree && !t.is_gluten_free)

  // Turning on a dietary mode removes any already-selected toppings it forbids, // the "gray out and delete" behaviour for e.g. bacon on a vegan pizza.
  useEffect(() => {
    setSelected((prev) => {
      const next = new Map(prev)
      let changed = false
      for (const id of prev.keys()) {
        const t = byId.get(id)
        if (t && ((vegan && !t.is_vegan) || (glutenFree && !t.is_gluten_free))) {
          next.delete(id)
          changed = true
        }
      }
      return changed ? next : prev
    })
  }, [vegan, glutenFree, byId])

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
        <h1 className="mt-4 font-display text-3xl font-bold">{tr('builder.startFrom')}</h1>
        <p className="mt-3 text-muted">{tr('builder.startFromHint')}</p>
        <Link to="/menu" className="btn btn-primary mt-6 px-6 py-3">
          {tr('builder.goToMenu')}
        </Link>
      </div>
    )
  }

  // Only spin when there is nothing to show. A language switch refetches both
  // of these, and blanking a half-built pizza back to a spinner to retranslate
  // its labels is a worse answer than leaving the previous names up for the
  // moment the request takes.
  if ((pLoading && !product) || (tLoading && !toppings)) return <Spinner />
  if (pError || !product) return <ErrorBox message={pError ?? tr('builder.notFound')} />

  const extraTotal = selectedList
    .filter(({ topping }) => !defaultIds.has(topping.id))
    .reduce((sum, { topping }) => sum + topping.price, 0)
  const crust = glutenFree ? GF_SURCHARGE : 0
  const unit = product.base_price + extraTotal + crust
  const total = unit * quantity

  function toggle(id: number) {
    const t = byId.get(id)
    if (t && disallows(t)) return // can't select a topping the current diet forbids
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
      categoryId: product!.category_id,
      glutenFree,
      // Everything the builder makes is a pizza, so the resulting line can be
      // reopened here to change. This is what shows the Edit button in the cart.
      customizable: true,
      toppings: selectedList.map(({ topping, placement }) => ({
        id: topping.id,
        name: topping.name,
        slug: topping.slug,
        price: defaultIds.has(topping.id) ? 0 : topping.price,
        placement,
      })),
      quantity,
    })
    // The edit is committed, so its parked draft is spent.
    clearEditDraft()
    navigate('/cart')
  }

  const canvasToppings = selectedList.map(({ topping, placement }) => ({
    id: topping.id,
    name: topping.name,
    slug: topping.slug,
    placement,
  }))

  return (
    <div className="mx-auto flex h-[calc(100svh-var(--header-h)-var(--tabbar-h))] max-w-shell flex-col px-4 pt-4 lg:block lg:h-auto lg:py-10">
      <BackLink to="/menu" label={tr('common.backToMenu')} className="shrink-0" />

      {/* Three stacked panes on a phone, two columns from `lg`.
        *
        * The phone layout is a fixed-height column between the header and the
        * tab bar, and only the middle pane scrolls. A sticky preview was not
        * enough: the toppings slid *underneath* the pizza, so the list was
        * partly hidden behind it and the boundary between the two was a blur
        * rather than an edge. Giving the palette its own scroll box means the
        * pizza occupies space the toppings can never enter. */}
      <div className="mt-2 flex min-h-0 flex-1 flex-col gap-2 pb-2 lg:mt-4 lg:grid lg:flex-none lg:grid-cols-2 lg:gap-10 lg:pb-0">
        {/* Pizza preview + summary. shrink-0 so the palette, not the pizza, is
          * what gives up room on a short screen. */}
        <div className="shrink-0 lg:sticky lg:top-24 lg:self-start">
          <div className="warm-radial card mx-auto w-full max-w-[13.5rem] p-2 sm:max-w-[16rem] lg:max-w-none lg:p-6">
            <PizzaCanvas toppings={canvasToppings} />
          </div>

          <h1 className="mt-1.5 truncate text-center font-display text-base font-bold lg:mt-6 lg:text-start lg:text-3xl">
            {product.name}
          </h1>
          <DietaryBadges
            vegan={vegan}
            glutenFree={glutenFree}
            glutenFreeLabel={tr('menu.glutenFree')}
            className="mt-2 hidden lg:flex"
          />
          <p className="mt-1 hidden text-muted lg:block">{product.description}</p>

          {/* Desktop only. On a phone this pair lives in the fixed bar below,
            * because a sticky header tall enough to hold it would leave almost
            * no room for the toppings it is meant to sit above. */}
          <div className="mt-5 hidden items-center gap-4 lg:flex">
            <div className="flex items-center gap-1 rounded-full bg-raise p-1 ring-1 ring-line">
              <button type="button" onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="grid h-8 w-8 place-items-center rounded-full text-lg font-bold text-muted transition-colors hover:bg-line hover:text-cream"
                aria-label={tr('builder.decrease')}>−</button>
              <span className="tabular w-6 text-center font-semibold">{quantity}</span>
              <button type="button" onClick={() => setQuantity((q) => q + 1)}
                className="grid h-8 w-8 place-items-center rounded-full text-lg font-bold text-muted transition-colors hover:bg-line hover:text-cream"
                aria-label={tr('builder.increase')}>+</button>
            </div>
            <button type="button" onClick={addToOrder}
              className="btn btn-primary shine flex-1 px-6 py-3">
              {tr('builder.addToOrder', { amount: format(total) })}
            </button>
          </div>
        </div>

        {/* Topping palette + placement. The only pane that scrolls on a
          * phone: min-h-0 is what lets a flex child shrink below its content
          * and actually become a scroll box. */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pe-1 lg:overflow-visible lg:pe-0">
          <h2 className="font-display text-2xl font-bold">{tr('builder.yourToppings')}</h2>
          <p className="mt-1 text-sm text-muted">
            {tr('builder.priceBreakdown', {
              base: format(product.base_price),
              extras: format(extraTotal),
            })}
            {glutenFree ? ` ${tr('builder.plusCrust', { amount: format(GF_SURCHARGE) })}` : ''}
          </p>

          {/* Dietary controls. Turning one on greys out and removes toppings it
              forbids, mirroring what the kitchen can actually make. */}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <ChipButton
              tone="vegan"
              active={vegan}
              disabled={veganLocked}
              onClick={() => setVegan((v) => !v)}
            >
              🌱 {tr('menu.vegan')}
            </ChipButton>
            {gfAvailable && (
              <ChipButton
                tone="gf"
                active={glutenFree}
                onClick={() => setGlutenFree((v) => !v)}
              >
                {tr('builder.glutenFreeCrust')} <bdi>{formatSigned(GF_SURCHARGE)}</bdi>
              </ChipButton>
            )}
          </div>

          <div className="mt-6 space-y-6">
            {KIND_ORDER.map(({ kind, label }) => {
              const items = (toppings ?? []).filter((t) => t.kind === kind)
              if (items.length === 0) return null
              return (
                <div key={kind}>
                  <h3 className="text-sm font-semibold uppercase tracking-wider text-muted">{tr(label)}</h3>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {items.map((t) => {
                      const on = selected.has(t.id)
                      const isDefault = defaultIds.has(t.id)
                      const blocked = disallows(t)
                      const reason = vegan && !t.is_vegan
                        ? tr('builder.blockedVegan')
                        : tr('builder.blockedGlutenFree')
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => toggle(t.id)}
                          disabled={blocked}
                          title={blocked ? reason : undefined}
                          className={`flex min-w-0 items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-medium transition-colors lg:gap-2 lg:px-3 lg:py-2 lg:text-sm ${
                            blocked
                              ? 'cursor-not-allowed border-line bg-surface text-muted opacity-40 grayscale'
                              : on
                                ? 'border-flame bg-flame/15 text-cream'
                                : 'border-line bg-raise text-muted hover:text-cream'
                          }`}
                        >
                          <ToppingSprite sprite={spriteFor(t.slug)} size={22} uniform />
                          {t.name}
                          {blocked ? (
                            <span className="text-xs font-semibold text-ember">{reason}</span>
                          ) : isDefault ? (
                            <span className="text-xs font-semibold text-basil">{tr('builder.included')}</span>
                          ) : (
                            <span className="text-xs text-muted">{format(t.price)}</span>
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
              <h3 className="font-display text-lg font-bold">{tr('builder.placement')}</h3>
              <p className="mt-1 text-sm text-muted">{tr('builder.placementHint')}</p>
              {/* Name above, picker below, for every row without exception.
                * Laid out as one wrapping line, a long topping name pushed the
                * picker onto a second row while a short one did not, so the
                * list came out visually ragged. Stacking makes the shape a
                * property of the component rather than of how long the word
                * happens to be. */}
              <ul className="mt-3 space-y-2">
                {selectedList.map(({ topping, placement }) => (
                  <li
                    key={topping.id}
                    className="flex flex-col gap-2 rounded-xl bg-raise px-3 py-2.5 ring-1 ring-line"
                  >
                    <span className="flex min-w-0 items-center gap-2 text-sm font-medium">
                      <ToppingSprite sprite={spriteFor(topping.slug)} size={22} uniform />
                      <span className="truncate">{topping.name}</span>
                    </span>
                    <PlacementPicker value={placement} onChange={(p) => setPlacement(topping.id, p)} />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Action bar, phones only. The last pane of the column rather than
          * a fixed overlay, so it cannot cover the palette above it. */}
        <div className="shrink-0 border-t border-line pt-3 lg:hidden">
          <div className="flex items-center gap-3">
            <div className="flex shrink-0 items-center gap-1 rounded-full bg-raise p-1 ring-1 ring-line">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="grid h-8 w-8 place-items-center rounded-full text-lg font-bold text-muted transition-colors hover:bg-line hover:text-cream"
                aria-label={tr('builder.decrease')}
              >
                −
              </button>
              <span className="tabular w-6 text-center font-semibold">{quantity}</span>
              <button
                type="button"
                onClick={() => setQuantity((q) => q + 1)}
                className="grid h-8 w-8 place-items-center rounded-full text-lg font-bold text-muted transition-colors hover:bg-line hover:text-cream"
                aria-label={tr('builder.increase')}
              >
                +
              </button>
            </div>
            <button
              type="button"
              onClick={addToOrder}
              className="btn btn-primary shine min-w-0 flex-1 px-4 py-3 text-sm"
            >
              <span className="truncate">
                {tr('builder.addToOrder', { amount: format(total) })}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
