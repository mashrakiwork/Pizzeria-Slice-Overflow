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
  is_vegan: boolean
  is_gluten_free: boolean
  category_id: number
}

export interface ProductDetail extends Product {
  /** Toppings this pizza ships with, the builder pre-selects these. */
  default_topping_ids: number[]
}

export interface Topping {
  id: number
  name: string
  kind: ToppingKind
  price: number
  image_url: string
  is_available: boolean
  is_vegan: boolean
  is_gluten_free: boolean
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
  product_slug: string | null
  category_id: number | null
  /** Basket the order must reach before the offer applies, if any. */
  min_subtotal: number | null
  /** Matching items the basket needs, for the quantity bundles. */
  min_quantity: number | null
  /** Hours of day the offer runs, in UTC, rendered locally by the client. */
  daypart_start_hour: number | null
  daypart_end_hour: number | null
  /** Prerendered summaries of the above, e.g. ["Orders over $40"]. */
  conditions: string[]
}

export interface User {
  id: number
  email: string | null
  phone: string | null
  full_name: string
  is_guest: boolean
}

export interface AuthToken {
  access_token: string
  token_type: string
}

export interface OrderItem {
  name: string
  image_url: string
  unit_price: number
  quantity: number
  line_total: number
  toppings: { name: string; price: number }[]
  gluten_free: boolean
  discount: number
  deal_label: string | null
}

export type OrderStage =
  | 'pending'
  | 'confirmed'
  | 'preparing'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled'

export interface TrackingStop {
  key: OrderStage
  label: string
  detail: string
  at: string | null
  reached: boolean
  current: boolean
}

export interface Tracking {
  stage: OrderStage
  stops: TrackingStop[]
  /** The rider's position along the tracker, 0..1 (clamped at the door). */
  progress: number
  /** Counts up past the promise, the clock does not stop at 30 minutes. */
  elapsed_seconds: number
  eta_at: string | null
  promised_at: string | null
  seconds_to_eta: number
  is_late: boolean
  late_by_seconds: number
}

export interface Order {
  id: number
  number: string
  status: OrderStage
  payment_status: string
  delivery_name: string
  delivery_phone: string
  delivery_address: string
  subtotal: number
  discount: number
  delivery_fee: number
  total: number
  created_at: string
  items: OrderItem[]
  /** Null until payment settles and the kitchen clock starts. */
  tracking: Tracking | null
}

export interface CheckoutResponse {
  order: Order
  client_secret: string
  publishable_key: string
  mock: boolean
}
