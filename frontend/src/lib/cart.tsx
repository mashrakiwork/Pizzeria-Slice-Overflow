import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from './api'
import type { CouponCheck, Deal } from './types'
import type { Placement } from './toppingVisuals'

// Surcharge for a gluten-free crust. Mirrors settings.gluten_free_surcharge on
// the backend, which is authoritative for what actually gets charged.
export const GF_SURCHARGE = 2.5

export interface CartToppingRef {
  id: number
  name: string
  /** Identity, so artwork survives a language switch. Optional because
   *  baskets saved before this existed are still in localStorage. */
  slug?: string
  price: number
  placement: Placement
}

export interface CartItem {
  id: string // unique per cart line (same pizza with different toppings = different lines)
  slug: string
  name: string
  imageUrl: string
  basePrice: number
  categoryId: number
  toppings: CartToppingRef[]
  glutenFree?: boolean
  quantity: number
  /**
   * Whether this line can be reopened in the builder to change its toppings.
   *
   * True only for pizzas, which are the only items the builder makes. A drink
   * has nothing to edit, so it never carries the flag and never shows the
   * button. Optional because baskets saved before this existed omit it, and a
   * missing flag reads as "not editable", which is the safe default.
   */
  customizable?: boolean
}

/**
 * A pizza's configuration, parked while it is re-edited in the builder.
 *
 * Editing works by deleting the line and rebuilding it, not by mutating it in
 * place, so between the two the pizza's setup has to live somewhere. It goes
 * in sessionStorage rather than router state because the line is already gone
 * from the cart: if a refresh lost the draft, the customer would lose both the
 * item and the edit. sessionStorage survives a refresh and is scoped to the
 * one tab, which is exactly the lifetime an in-progress edit wants.
 */
export interface EditDraft {
  slug: string
  glutenFree: boolean
  quantity: number
  // Ids and placements only: the builder reprices from the live menu, so the
  // stored prices would be the wrong thing to trust anyway.
  toppings: { id: number; placement: Placement }[]
}

const EDIT_DRAFT_KEY = 'sliceoverflow-edit-draft'

/** Park a cart line's configuration for the builder to pick up. */
export function stashEditDraft(item: CartItem): void {
  const draft: EditDraft = {
    slug: item.slug,
    glutenFree: item.glutenFree ?? false,
    quantity: item.quantity,
    toppings: item.toppings.map((t) => ({ id: t.id, placement: t.placement })),
  }
  try {
    sessionStorage.setItem(EDIT_DRAFT_KEY, JSON.stringify(draft))
  } catch {
    /* private-mode or quota: editing just falls back to defaults */
  }
}

/**
 * Read the parked draft if it belongs to `slug`, without clearing it.
 *
 * Reading and clearing are separate on purpose. Clearing here would make this
 * impure, which React's StrictMode double-invocation would then trip over,
 * consuming the draft on a throwaway render. The builder clears it when it
 * leaves instead (see Builder.tsx).
 */
export function peekEditDraft(slug: string): EditDraft | null {
  try {
    const raw = sessionStorage.getItem(EDIT_DRAFT_KEY)
    if (!raw) return null
    const draft = JSON.parse(raw) as EditDraft
    if (draft?.slug !== slug || !Array.isArray(draft.toppings)) return null
    return draft
  } catch {
    return null
  }
}

export function clearEditDraft(): void {
  try {
    sessionStorage.removeItem(EDIT_DRAFT_KEY)
  } catch {
    /* nothing to clean up */
  }
}

export function unitPrice(
  item: Pick<CartItem, 'basePrice' | 'toppings' | 'glutenFree'>,
): number {
  const toppings = item.toppings.reduce((sum, t) => sum + t.price, 0)
  const crust = item.glutenFree ? GF_SURCHARGE : 0
  return item.basePrice + toppings + crust
}

const round2 = (n: number) => Math.round(n * 100) / 100

/**
 * A unique id for a cart line.
 *
 * Not `crypto.randomUUID()` directly. That method is `[SecureContext]` in the
 * spec, so it exists on https and on localhost and is **undefined** over plain
 * http to a LAN address, which is exactly how a phone reaches a dev server.
 * Calling it there threw inside the add-to-cart handler, React tore down the
 * tree, and the customer got a blank page with an empty cart behind it.
 *
 * `getRandomValues` carries no such restriction, so it is the fallback, and a
 * timestamp is the last resort. This id is only a React key for a basket line,
 * never a security token, so uniqueness within one browser tab is all it owes.
 */
function newLineId(): string {
  if (typeof crypto !== 'undefined') {
    if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()

    if (typeof crypto.getRandomValues === 'function') {
      const bytes = crypto.getRandomValues(new Uint8Array(16))
      bytes[6] = (bytes[6] & 0x0f) | 0x40 // version 4
      bytes[8] = (bytes[8] & 0x3f) | 0x80 // variant 1
      const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
      return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
    }
  }
  return `line-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export interface AppliedDeal {
  percent: number
  label: string
  amount: number
}

/** A deal the basket qualifies for on everything except its size. */
export interface LockedDeal {
  percent: number
  label: string
  /** Extra spend needed to unlock it, when the gate is a minimum basket. */
  shortfall: number | null
  /** Extra matching items needed, when the gate is a quantity bundle. */
  itemsShort: number | null
}

const matches = (deal: Deal, item: CartItem) =>
  deal.product_slug === item.slug ||
  (deal.category_id !== null && deal.category_id === item.categoryId)

/** How many items in the basket a given offer applies to.
 *
 *  Counted per deal, not per basket: "any two pizzas" must not be unlocked by
 *  one pizza and two colas. */
function matchedQuantity(deal: Deal, items: CartItem[]): number {
  return items.reduce((n, item) => (matches(deal, item) ? n + item.quantity : n), 0)
}

/** Whether the basket satisfies every condition on an offer. */
function unlocked(deal: Deal, items: CartItem[], subtotal: number): boolean {
  if (deal.min_subtotal !== null && subtotal < deal.min_subtotal) return false
  if (deal.min_quantity !== null && matchedQuantity(deal, items) < deal.min_quantity) return false
  return true
}

/** The best active deal for a cart line (mirrors the server's per-line rule).
 *
 *  The whole basket is needed, not just this line, because a condition can be
 *  about the order as a whole: a minimum spend, or a minimum number of matching
 *  items. Same two-pass rule the server applies in services/orders.py. */
function bestDealFor(
  item: CartItem,
  deals: Deal[],
  items: CartItem[],
  subtotal: number,
): AppliedDeal | null {
  const applicable = deals.filter((d) => matches(d, item) && unlocked(d, items, subtotal))
  if (applicable.length === 0) return null
  const best = applicable.reduce((a, b) => (b.discount_percent > a.discount_percent ? b : a))
  const lineTotal = unitPrice(item) * item.quantity
  return {
    percent: best.discount_percent,
    label: best.title,
    amount: round2((lineTotal * best.discount_percent) / 100),
  }
}

/** The nearest deal the basket has not yet unlocked, so the cart can say how
 *  much more it would take, a min-spend offer is worth nothing to a customer
 *  who never finds out it exists. */
function nextUnlockFor(items: CartItem[], deals: Deal[], subtotal: number): LockedDeal | null {
  if (items.length === 0) return null
  const locked = deals.filter(
    (d) => !unlocked(d, items, subtotal) && items.some((item) => matches(d, item)),
  )
  if (locked.length === 0) return null

  // Whichever is closest to reach. A spend gap is measured in money and a
  // quantity gap in items, so both are ranked by what it would cost to close
  // them, taking the cheapest matching line as the price of one more.
  const costToUnlock = (d: Deal): number => {
    if (d.min_subtotal !== null && subtotal < d.min_subtotal) return d.min_subtotal - subtotal
    const short = (d.min_quantity ?? 0) - matchedQuantity(d, items)
    const prices = items.filter((i) => matches(d, i)).map((i) => unitPrice(i))
    return short * Math.min(...prices)
  }
  const best = locked.reduce((a, b) => {
    const ca = costToUnlock(a)
    const cb = costToUnlock(b)
    if (ca !== cb) return cb < ca ? b : a
    return b.discount_percent > a.discount_percent ? b : a
  })

  const itemsShort = (best.min_quantity ?? 0) - matchedQuantity(best, items)
  return {
    percent: best.discount_percent,
    label: best.title,
    shortfall:
      best.min_subtotal !== null && subtotal < best.min_subtotal
        ? round2(best.min_subtotal - subtotal)
        : null,
    itemsShort: itemsShort > 0 ? itemsShort : null,
  }
}

interface CartContextValue {
  items: CartItem[]
  count: number
  subtotal: number
  discount: number
  /** The coupon the customer entered, already validated by the server.
   *  Held here rather than on the cart page so it survives the walk to
   *  checkout without being passed through the router. */
  coupon: CouponCheck | null
  setCoupon: (coupon: CouponCheck | null) => void
  /** What the coupon takes off, after deals. Zero when none is applied. */
  couponDiscount: number
  addItem: (item: Omit<CartItem, 'id'>) => void
  setQuantity: (id: string, quantity: number) => void
  removeItem: (id: string) => void
  clear: () => void
  /** The deal applied to a line, if any, for showing savings in the UI. */
  dealFor: (item: CartItem) => AppliedDeal | null
  /** The closest deal this basket has not unlocked yet, if any. */
  nextUnlock: LockedDeal | null
}

const CartContext = createContext<CartContextValue | null>(null)
const STORAGE_KEY = 'sliceoverflow-cart'

/** Whether a value from storage is shaped like a cart line we can price. */
function isUsableLine(value: unknown): value is CartItem {
  if (typeof value !== 'object' || value === null) return false
  const line = value as Partial<CartItem>
  return (
    typeof line.slug === 'string' &&
    typeof line.basePrice === 'number' &&
    Number.isFinite(line.basePrice) &&
    typeof line.quantity === 'number' &&
    line.quantity > 0 &&
    Array.isArray(line.toppings)
  )
}

/**
 * Read the saved basket, discarding anything malformed.
 *
 * A `JSON.parse` cast is not validation. Whatever is in localStorage was
 * written by some older version of this app, or by hand, and a line missing
 * its `toppings` array is enough to throw during render and blank the page.
 * Storage is untrusted input like any other, so each line is checked and bad
 * ones are dropped rather than trusted into the pricing code.
 */
function loadInitial(): CartItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(isUsableLine).map((line) => ({
      ...line,
      // Older baskets predate the generated line id and the topping slug.
      id: typeof line.id === 'string' && line.id ? line.id : newLineId(),
      toppings: line.toppings.filter((t) => typeof t?.price === 'number'),
    }))
  } catch {
    return []
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const { i18n } = useTranslation()
  const [items, setItems] = useState<CartItem[]>(loadInitial)
  const [deals, setDeals] = useState<Deal[]>([])
  const [coupon, setCoupon] = useState<CouponCheck | null>(null)

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
  }, [items])

  // Active deals drive the discount preview so the cart shows the same total the
  // server will charge. Failures are non-fatal, the cart just shows no discount.
  //
  // Refetched on a language change, because a deal's title comes back
  // translated: without this the cart, mounted once at app start, kept showing
  // the offer name in whatever language the page opened in.
  useEffect(() => {
    api
      .deals()
      .then((d) => setDeals(d.filter((x) => x.is_active)))
      .catch(() => setDeals([]))
  }, [i18n.resolvedLanguage])

  const value = useMemo<CartContextValue>(() => {
    const addItem: CartContextValue['addItem'] = (item) =>
      setItems((prev) => [...prev, { ...item, id: newLineId() }])

    const setQuantity: CartContextValue['setQuantity'] = (id, quantity) =>
      setItems((prev) =>
        prev
          .map((it) => (it.id === id ? { ...it, quantity: Math.max(0, quantity) } : it))
          .filter((it) => it.quantity > 0),
      )

    const removeItem: CartContextValue['removeItem'] = (id) =>
      setItems((prev) => prev.filter((it) => it.id !== id))

    const count = items.reduce((n, it) => n + it.quantity, 0)
    const subtotal = items.reduce((s, it) => s + unitPrice(it) * it.quantity, 0)
    const discount = items.reduce(
      (s, it) => s + (bestDealFor(it, deals, items, subtotal)?.amount ?? 0),
      0,
    )

    // An empty basket cannot carry a coupon, and a stale one would otherwise
    // survive a "clear cart" and reappear on the next order.
    const activeCoupon = items.length > 0 ? coupon : null

    return {
      items,
      count,
      subtotal,
      discount,
      coupon: activeCoupon,
      setCoupon,
      couponDiscount: activeCoupon?.discount ?? 0,
      addItem,
      setQuantity,
      removeItem,
      clear: () => {
        setItems([])
        setCoupon(null)
      },
      dealFor: (item) => bestDealFor(item, deals, items, subtotal),
      nextUnlock: nextUnlockFor(items, deals, subtotal),
    }
  }, [items, deals, coupon])

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used within <CartProvider>')
  return ctx
}
