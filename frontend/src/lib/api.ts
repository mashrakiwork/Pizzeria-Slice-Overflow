// Thin, typed wrapper around the backend REST API.
// Uses relative /api URLs, proxied to the backend by Vite in dev.

import type { Category, Deal, Product, ProductDetail, Topping } from './types'

const BASE = '/api'

async function getJSON<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`)
  if (!res.ok) {
    throw new Error(`Request failed (${res.status}): ${path}`)
  }
  return res.json() as Promise<T>
}

function queryString(params: Record<string, string | boolean | undefined>): string {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== '')
  if (entries.length === 0) return ''
  const usp = new URLSearchParams()
  for (const [k, v] of entries) usp.set(k, String(v))
  return `?${usp.toString()}`
}

export interface ProductQuery {
  category?: string
  search?: string
  available_only?: boolean
}

export const api = {
  categories: () => getJSON<Category[]>('/menu/categories'),
  products: (q: ProductQuery = {}) =>
    getJSON<Product[]>(
      `/menu/products${queryString({
        category: q.category,
        search: q.search,
        available_only: q.available_only,
      })}`,
    ),
  product: (slug: string) => getJSON<ProductDetail>(`/menu/products/${slug}`),
  toppings: () => getJSON<Topping[]>('/menu/toppings'),
  deals: (includeInactive = false) =>
    getJSON<Deal[]>(`/deals${includeInactive ? '?include_inactive=true' : ''}`),
}
