import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Placement } from './toppingVisuals'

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
  toppings: CartToppingRef[]
  quantity: number
}

export function unitPrice(item: Pick<CartItem, 'basePrice' | 'toppings'>): number {
  return item.basePrice + item.toppings.reduce((sum, t) => sum + t.price, 0)
}

interface CartContextValue {
  items: CartItem[]
  count: number
  subtotal: number
  addItem: (item: Omit<CartItem, 'id'>) => void
  setQuantity: (id: string, quantity: number) => void
  removeItem: (id: string) => void
  clear: () => void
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

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
  }, [items])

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

    return { items, count, subtotal, addItem, setQuantity, removeItem, clear: () => setItems([]) }
  }, [items])

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used within <CartProvider>')
  return ctx
}
