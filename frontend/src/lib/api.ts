// Thin, typed wrapper around the backend REST API.
// Uses relative /api URLs, proxied to the backend by Vite in dev, and attaches
// the stored JWT (if any) to every request.

import type {
  AuthToken,
  Category,
  CheckoutResponse,
  Deal,
  Order,
  Product,
  ProductDetail,
  Topping,
  User,
} from './types'

const BASE = '/api'
export const TOKEN_KEY = 'sliceoverflow-token'

function authHeaders(): Record<string, string> {
  const token = localStorage.getItem(TOKEN_KEY)
  return token ? { Authorization: `Bearer ${token}` } : {}
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!res.ok) {
    let detail = `Request failed (${res.status})`
    try {
      const data = await res.json()
      if (data?.detail) detail = typeof data.detail === 'string' ? data.detail : detail
    } catch {
      /* ignore non-JSON error bodies */
    }
    throw new Error(detail)
  }
  if (res.status === 204) return undefined as T
  return res.json() as Promise<T>
}

export interface ProductQuery {
  category?: string
  search?: string
  available_only?: boolean
  vegan?: boolean
  gluten_free?: boolean
}

function queryString(params: Record<string, string | boolean | undefined>): string {
  const usp = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') usp.set(k, String(v))
  }
  const s = usp.toString()
  return s ? `?${s}` : ''
}

export interface CheckoutPayload {
  items: { slug: string; topping_ids: number[]; quantity: number; gluten_free: boolean }[]
  delivery: { name: string; phone: string; address: string }
}

export const api = {
  // Menu
  categories: () => request<Category[]>('GET', '/menu/categories'),
  products: (q: ProductQuery = {}) =>
    request<Product[]>(
      'GET',
      `/menu/products${queryString({
        category: q.category,
        search: q.search,
        available_only: q.available_only,
        vegan: q.vegan,
        gluten_free: q.gluten_free,
      })}`,
    ),
  product: (slug: string) => request<ProductDetail>('GET', `/menu/products/${slug}`),
  toppings: () => request<Topping[]>('GET', '/menu/toppings'),
  deals: (includeInactive = false) =>
    request<Deal[]>('GET', `/deals${includeInactive ? '?include_inactive=true' : ''}`),
  // Rerolls the campaign windows so a long-running demo still has live offers.
  refreshDeals: () => request<Deal[]>('POST', '/deals/refresh'),

  // Auth
  register: (email: string, password: string, full_name: string) =>
    request<AuthToken>('POST', '/auth/register', { email, password, full_name }),
  login: (email: string, password: string) =>
    request<AuthToken>('POST', '/auth/login', { email, password }),
  requestOtp: (phone: string) =>
    request<{ detail: string; dev_code?: string }>('POST', '/auth/guest/request-otp', { phone }),
  verifyOtp: (phone: string, code: string) =>
    request<AuthToken>('POST', '/auth/guest/verify-otp', { phone, code }),
  me: () => request<User>('GET', '/auth/me'),

  // Orders
  // Orders are addressed by their public number, never the database id.
  createOrder: (payload: CheckoutPayload) =>
    request<CheckoutResponse>('POST', '/orders', payload),
  confirmOrder: (number: string) => request<Order>('POST', `/orders/${number}/confirm`),
  myOrders: () => request<Order[]>('GET', '/orders'),
  order: (number: string) => request<Order>('GET', `/orders/${number}`),
  // Demo-only: skip the wait instead of watching a 30-minute timer.
  rushOrder: (number: string, target: 'next' | 'delivered' = 'next') =>
    request<Order>('POST', `/orders/${number}/rush`, { target }),
}
