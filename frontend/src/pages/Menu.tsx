import { useState } from 'react'
import ProductCard from '../components/ProductCard'
import { ErrorBox, SectionHeading, Spinner } from '../components/StateBlocks'
import { api } from '../lib/api'
import { useFetch } from '../lib/useFetch'

export default function Menu() {
  const [category, setCategory] = useState<string>('')
  const [search, setSearch] = useState('')

  const { data: categories } = useFetch(() => api.categories(), [])
  const {
    data: products,
    loading,
    error,
  } = useFetch(() => api.products({ category: category || undefined, search: search || undefined }), [
    category,
    search,
  ])

  const tabs = [{ slug: '', name: 'All' }, ...(categories ?? [])]

  return (
    <div className="mx-auto max-w-6xl px-4 py-14">
      <SectionHeading eyebrow="Our menu" title="Pick your favorites" />

      <div className="mt-8 flex flex-col items-center gap-4">
        <div className="flex flex-wrap justify-center gap-2">
          {tabs.map((t) => (
            <button
              key={t.slug || 'all'}
              type="button"
              onClick={() => setCategory(t.slug)}
              className={`rounded-full px-5 py-2 text-sm font-semibold transition-colors ${
                category === t.slug
                  ? 'bg-orange text-charcoal shadow-warm'
                  : 'bg-surface text-muted ring-1 ring-line hover:text-cream'
              }`}
            >
              {t.name}
            </button>
          ))}
        </div>

        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search the menu…"
          className="w-full max-w-sm rounded-full border border-line bg-surface px-5 py-2.5 text-sm text-cream outline-none placeholder:text-muted focus:border-orange focus:ring-2 focus:ring-orange/20"
        />
      </div>

      {error && <ErrorBox message={error} />}
      {loading && <Spinner />}

      {!loading && products && (
        <>
          {products.length === 0 ? (
            <p className="py-16 text-center text-muted">No items match your search.</p>
          ) : (
            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {products.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}
