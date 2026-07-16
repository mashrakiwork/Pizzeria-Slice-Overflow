// Shared types mirroring the backend API response schemas.

export interface Category {
  id: number
  name: string
  slug: string
  sort_order: number
}

export type ToppingKind = 'cheese' | 'meat' | 'veggie' | 'sauce'

export interface Product {
  id: number
  name: string
  slug: string
  description: string
  base_price: number
  image_url: string
  is_available: boolean
  is_customizable: boolean
  category_id: number
}

export interface ProductDetail extends Product {
  /** Toppings this pizza ships with — the builder pre-selects these. */
  default_topping_ids: number[]
}

export interface Topping {
  id: number
  name: string
  kind: ToppingKind
  price: number
  image_url: string
  is_available: boolean
}

export interface DealProduct {
  slug: string
  name: string
  base_price: number
  discounted_price: number
}

export interface Deal {
  id: number
  title: string
  description: string
  image_url: string
  discount_percent: number
  starts_at: string
  ends_at: string
  is_featured: boolean
  is_active: boolean
  seconds_remaining: number | null
  product: DealProduct | null
}
