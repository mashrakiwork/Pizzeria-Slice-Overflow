import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api } from './api'
import type { Deal } from './types'
import type { Placement } from './toppingVisuals'

// Surcharge for a gluten-free crust. Mirrors settings.gluten_free_surcharge on
// the backend, which is authoritative for what actually gets charged.
export const GF_SURCHARGE = 2.5

export interface CartToppingRef {
  id: number
  name: string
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
}

export function unitPrice(
  item: Pick<CartItem, 'basePrice' | 'toppings' | 'glutenFree'>,
): number {
  const toppings = item.toppings.reduce((sum, t) => sum + t.price, 0)
  const crust = item.glutenFree ? GF_SURCHARGE : 0
  return item.basePrice + toppings + crust
}

const round2 = (n: number) => Math.round(n * 100) / 100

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

function loadInitial(): CartItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as CartItem[]) : []
  } catch {
    return []
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(loadInitial)
  const [deals, setDeals] = useState<Deal[]>([])

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
  }, [items])

  // Active deals drive the discount preview so the cart shows the same total the
  // server will charge. Failures are non-fatal, the cart just shows no discount.
  useEffect(() => {
    api
      .deals()
      .then((d) => setDeals(d.filter((x) => x.is_active)))
      .catch(() => setDeals([]))
  }, [])

  const value = useMemo<CartContextValue>(() => {
    const addItem: CartContextValue['addItem'] = (item) =>
      setItems((prev) => [...prev, { ...item, id: crypto.randomUUID() }])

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

    return {
      items,
      count,
      subtotal,
      discount,
      addItem,
      setQuantity,
      removeItem,
      clear: () => setItems([]),
      dealFor: (item) => bestDealFor(item, deals, items, subtotal),
      nextUnlock: nextUnlockFor(items, deals, subtotal),
    }
  }, [items, deals])

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used within <CartProvider>')
  return ctx
}
