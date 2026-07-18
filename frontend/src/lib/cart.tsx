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

/** The best active deal for a cart line (mirrors the server's per-line rule). */
function bestDealFor(item: CartItem, deals: Deal[]): AppliedDeal | null {
  const applicable = deals.filter(
    (d) =>
      d.product_slug === item.slug ||
      (d.category_id != null && d.category_id === item.categoryId),
  )
  if (applicable.length === 0) return null
  const best = applicable.reduce((a, b) => (b.discount_percent > a.discount_percent ? b : a))
  const lineTotal = unitPrice(item) * item.quantity
  return {
    percent: best.discount_percent,
    label: best.title,
    amount: round2((lineTotal * best.discount_percent) / 100),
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
  /** The deal applied to a line, if any — for showing savings in the UI. */
  dealFor: (item: CartItem) => AppliedDeal | null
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
  // server will charge. Failures are non-fatal — the cart just shows no discount.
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

    const dealFor: CartContextValue['dealFor'] = (item) => bestDealFor(item, deals)

    const count = items.reduce((n, it) => n + it.quantity, 0)
    const subtotal = items.reduce((s, it) => s + unitPrice(it) * it.quantity, 0)
    const discount = items.reduce((s, it) => s + (bestDealFor(it, deals)?.amount ?? 0), 0)

    return {
      items,
      count,
      subtotal,
      discount,
      addItem,
      setQuantity,
      removeItem,
      clear: () => setItems([]),
      dealFor,
    }
  }, [items, deals])

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used within <CartProvider>')
  return ctx
}
