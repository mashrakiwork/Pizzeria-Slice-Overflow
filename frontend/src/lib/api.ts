// Thin, typed wrapper around the backend REST API.
// Uses relative /api URLs, proxied to the backend by Vite in dev, and attaches
// the stored JWT (if any) to every request.

import type {
  AuthToken,
  Category,
  CheckoutResponse,
  Deal,
  Coupon,
  CouponCheck,
  ExchangeRates,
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

// Menu copy is translated server-side, so every request has to say which
// language it wants. Accept-Language rather than a query parameter: it applies
// to POSTs too (an order snapshots its line names in the language it was
// placed in) and it keeps the language out of every call signature.
let acceptLanguage = 'en'

export function setApiLanguage(lang: string): void {
  acceptLanguage = lang
}

/**
 * A failed request, carrying the status alongside the message.
 *
 * The status is what callers actually branch on. A screen that wants to say
 * "that address is already registered" in the reader's language needs to know
 * the response was a 409; the server's own `detail` is authored in English and
 * is a last-resort fallback, not something to show a Hebrew customer.
 */
export class ApiError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

/**
 * Pull something readable out of an error body.
 *
 * FastAPI answers a schema violation with `detail` as a *list* of per-field
 * objects, not a string, which the previous version dropped on the floor and
 * replaced with "Request failed (422)". That is what a customer saw after
 * typing an address the server's email validator rejected: a number, with no
 * hint that the problem was the address or which field to go back to.
 */
function extractDetail(data: unknown, status: number): string {
  const detail = (data as { detail?: unknown } | null)?.detail
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail)) {
    const messages = detail
      .map((item) => (item as { msg?: unknown })?.msg)
      .filter((msg): msg is string => typeof msg === 'string')
    if (messages.length > 0) return messages.join('. ')
  }
  return `Request failed (${status})`
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'Accept-Language': acceptLanguage,
      ...authHeaders(),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!res.ok) {
    let detail = `Request failed (${res.status})`
    try {
      detail = extractDetail(await res.json(), res.status)
    } catch {
      /* ignore non-JSON error bodies */
    }
    throw new ApiError(detail, res.status)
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
  /** Only the kitchen's own recipes, excluding the Build Your Own base. */
  signature?: boolean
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
  /** What to charge in. The server prices in its base currency regardless and
   *  records the rate, so this only decides the currency of the charge. */
  currency: string
  /** Optional coupon code, validated and applied server-side. */
  coupon_code?: string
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
        signature: q.signature,
      })}`,
    ),
  product: (slug: string) => request<ProductDetail>('GET', `/menu/products/${slug}`),
  toppings: () => request<Topping[]>('GET', '/menu/toppings'),
  deals: (includeInactive = false) =>
    request<Deal[]>('GET', `/deals${includeInactive ? '?include_inactive=true' : ''}`),
  // Rerolls the campaign windows so a long-running demo still has live offers.
  refreshDeals: () => request<Deal[]>('POST', '/deals/refresh'),

  // Currency
  rates: () => request<ExchangeRates>('GET', '/currency/rates'),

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
  // Social sign-in. The credential is an ID token from the provider, verified
  // server-side; in demo mode it doubles as a handle so repeat sign-ins land
  // on the same account.
  oauth: (provider: 'google' | 'apple', credential: string) =>
    request<AuthToken>('POST', '/auth/oauth', { provider, credential }),
  // Includes each provider's public client id, which the browser SDKs need to
  // start a real sign-in. Served by the backend so it cannot drift from the id
  // verification checks the token's audience against.
  signInProviders: () =>
    request<{ providers: Record<string, { configured: boolean; client_id: string }> }>(
      'GET',
      '/auth/providers',
    ),

  // Coupons
  coupons: () => request<Coupon[]>('GET', '/coupons'),
  checkCoupon: (code: string, subtotal: number, dealDiscount: number) =>
    request<CouponCheck>('POST', '/coupons/check', {
      code,
      subtotal,
      deal_discount: dealDiscount,
    }),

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
