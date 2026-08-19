import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import CouponPanel from '../components/CouponPanel'
import { api } from '../lib/api'
import { stashEditDraft, unitPrice, useCart, type CartItem, type LockedDeal } from '../lib/cart'
import { useMoney } from '../lib/money'
import { useFetch } from '../lib/useFetch'
import { useTranslation } from 'react-i18next'

const DELIVERY_FEE = 2.5

/** A min-spend offer the basket has not reached yet. Telling the customer how
 *  close they are is the whole reason the condition is worth having. */
export function UnlockNudge({ deal }: { deal: LockedDeal }) {
  const { t } = useTranslation()
  const { format } = useMoney()
  return (
    <div className="rounded-xl bg-gold/10 px-4 py-3 text-sm text-gold ring-1 ring-gold/25">
      {deal.itemsShort !== null
        ? t('deals.unlockItems', { count: deal.itemsShort, percent: deal.percent })
        : t('deals.unlockSpend', {
            amount: format(deal.shortfall ?? 0),
            percent: deal.percent,
          })}
    </div>
  )
}

export default function Cart() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const { format, formatSigned } = useMoney()
  const { items, subtotal, discount, setQuantity, removeItem, dealFor, nextUnlock, coupon, setCoupon, couponDiscount } =
    useCart()

  // A line's topping names are snapshotted when it is added, in the language
  // that was active then. The cart is a live pre-order view, not a receipt, so
  // it should read in the current language: look each topping up by its
  // language-independent slug and show the live name, falling back to the
  // stored one for baskets saved before slugs existed.
  const { data: liveToppings } = useFetch(() => api.toppings(), [i18n.resolvedLanguage])
  const liveName = useMemo(() => {
    const map = new Map<string, string>()
    liveToppings?.forEach((top) => map.set(top.slug, top.name))
    return map
  }, [liveToppings])
  const describe = (item: CartItem) =>
    item.toppings.map((ref) => (ref.slug && liveName.get(ref.slug)) || ref.name).join(', ')

  /**
   * Editing is delete-then-rebuild, not in-place mutation.
   *
   * The line's setup is parked, the line is removed, and the builder reopens
   * pre-filled. Removing first is what the customer asked for: the edited
   * pizza replaces the old one rather than adding a second.
   */
  function editItem(item: CartItem) {
    stashEditDraft(item)
    removeItem(item.id)
    navigate(`/builder?base=${item.slug}&edit=1`)
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-24 text-center">
        <div className="text-6xl">🛒</div>
        <h1 className="mt-4 font-display text-3xl font-bold">{t('cart.empty')}</h1>
        <p className="mt-3 text-muted">{t('cart.emptyHint')}</p>
        <Link to="/menu" className="btn btn-primary mt-6 px-6 py-3">
          {t('cart.browse')}
        </Link>
      </div>
    )
  }

  // Mirrors the server's order of operations: deals price the lines, then
  // one coupon comes off what is left, then delivery is added.
  const total = subtotal - discount - couponDiscount + DELIVERY_FEE

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="font-display text-3xl font-bold">{t('cart.title')}</h1>

      <div className="mt-8 grid gap-6 lg:grid-cols-3 lg:gap-8">
        <ul className="space-y-3 lg:col-span-2">
          {items.map((item) => {
            const line = unitPrice(item) * item.quantity
            const deal = dealFor(item)
            return (
              <li key={item.id} className="card flex gap-3 p-3 sm:gap-4 sm:p-4">
                <img
                  src={item.imageUrl}
                  alt={item.name}
                  className="h-20 w-20 shrink-0 rounded-xl object-cover sm:h-24 sm:w-28"
                />
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-display text-base font-bold sm:text-lg">{item.name}</h3>
                    {/* Edit above Remove, stacked with a gap. */}
                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      {/* Only pizzas carry `customizable`, so a drink never
                        * offers an edit it has nothing to do. */}
                      {item.customizable && (
                        <button
                          type="button"
                          onClick={() => editItem(item)}
                          className="btn-ghost text-sm"
                        >
                          {t('cart.edit')}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        className="btn-ghost text-sm"
                      >
                        {t('cart.remove')}
                      </button>
                    </div>
                  </div>
                  <p className="mt-1 text-sm text-muted line-clamp-2">
                    {item.toppings.length > 0 ? describe(item) : t('cart.noExtras')}
                    {item.glutenFree && ` · ${t('cart.glutenFree')}`}
                  </p>
                  {deal && (
                    <p className="mt-1 text-xs font-semibold text-basil">
                      {t('deals.applied', { percent: deal.percent, title: deal.label })}{' '}
                      <bdi>({formatSigned(-deal.amount)})</bdi>
                    </p>
                  )}

                  <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                    <div className="flex items-center gap-1 rounded-full bg-raise p-1 ring-1 ring-line">
                      <button
                        type="button"
                        onClick={() => setQuantity(item.id, item.quantity - 1)}
                        className="grid h-7 w-7 place-items-center rounded-full text-lg font-bold text-muted transition-colors hover:bg-line hover:text-cream"
                        aria-label={t('builder.decrease')}
                      >
                        −
                      </button>
                      <span className="tabular w-6 text-center text-sm font-semibold">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => setQuantity(item.id, item.quantity + 1)}
                        className="grid h-7 w-7 place-items-center rounded-full text-lg font-bold text-muted transition-colors hover:bg-line hover:text-cream"
                        aria-label={t('builder.increase')}
                      >
                        +
                      </button>
                    </div>
                    <span className="tabular flex flex-col items-end leading-tight">
                      {deal && (
                        <span className="text-xs text-muted line-through">{format(line)}</span>
                      )}
                      <span className="font-bold text-flame">
                        {format(line - (deal?.amount ?? 0))}
                      </span>
                    </span>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>

        <aside className="card h-fit p-5 sm:p-6 lg:sticky lg:top-24">
          <h2 className="font-display text-xl font-bold">{t('checkout.summary')}</h2>
          <dl className="tabular mt-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted">{t('cart.subtotal')}</dt>
              <dd>{format(subtotal)}</dd>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-basil">
                <dt>{t('cart.discount')}</dt>
                <dd>{formatSigned(-discount)}</dd>
              </div>
            )}
            {couponDiscount > 0 && (
              <div className="flex justify-between text-basil">
                <dt className="tabular">{coupon?.code}</dt>
                <dd>{formatSigned(-couponDiscount)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-muted">{t('cart.deliveryFee')}</dt>
              <dd>{format(DELIVERY_FEE)}</dd>
            </div>
            <div className="mt-2 flex justify-between border-t border-line pt-3 text-base font-bold">
              <dt>{t('cart.total')}</dt>
              <dd className="text-flame">{format(total)}</dd>
            </div>
          </dl>

          <CouponPanel
            subtotal={subtotal}
            dealDiscount={discount}
            applied={coupon}
            onApply={setCoupon}
          />

          {nextUnlock && (
            <div className="mt-4">
              <UnlockNudge deal={nextUnlock} />
            </div>
          )}

          <Link to="/checkout" className="btn btn-primary mt-5 w-full px-6 py-3">
            {t('cart.checkout')}
          </Link>
        </aside>
      </div>
    </div>
  )
}
