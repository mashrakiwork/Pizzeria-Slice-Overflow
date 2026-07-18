import { useEffect, useRef, useState } from 'react'
import Pagination from '../components/Pagination'
import ProductCard from '../components/ProductCard'
import Reveal from '../components/Reveal'
import { ErrorBox, SectionHeading, Spinner } from '../components/StateBlocks'
import { api } from '../lib/api'
import { useFetch } from '../lib/useFetch'

// 3 cards per row × 4 rows.
const PER_PAGE = 12

export default function Menu() {
  const [category, setCategory] = useState<string>('')
  const [search, setSearch] = useState('')
  const [vegan, setVegan] = useState(false)
  const [glutenFree, setGlutenFree] = useState(false)
  const [page, setPage] = useState(1)
  const gridTop = useRef<HTMLDivElement>(null)

  const { data: categories } = useFetch(() => api.categories(), [])
  const {
    data: products,
    loading,
    error,
  } = useFetch(
    () =>
      api.products({
        category: category || undefined,
        search: search || undefined,
        vegan: vegan || undefined,
        gluten_free: glutenFree || undefined,
      }),
    [category, search, vegan, glutenFree],
  )

  const tabs = [{ slug: '', name: 'All' }, ...(categories ?? [])]

  // A new filter or search changes the result set, so start back at page 1.
  useEffect(() => setPage(1), [category, search, vegan, glutenFree])

  const total = products?.length ?? 0
  const pageCount = Math.max(1, Math.ceil(total / PER_PAGE))
  // Clamp in case the current result set has fewer pages than the last one.
  const current = Math.min(page, pageCount)
  const pageItems = products?.slice((current - 1) * PER_PAGE, current * PER_PAGE) ?? []

  const goTo = (p: number) => {
    setPage(p)
    gridTop.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div className="relative overflow-hidden">
      {/* Animated warm backdrop so the header isn't floating on flat black. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[520px]" aria-hidden="true">
        <div className="animate-drift absolute left-1/4 top-[-8rem] h-96 w-96 -translate-x-1/2 rounded-full bg-orange/15 blur-3xl" />
        <div
          className="animate-drift absolute right-1/4 top-[-4rem] h-80 w-80 translate-x-1/2 rounded-full bg-tomato/12 blur-3xl"
          style={{ animationDelay: '4s' }}
        />
      </div>

      <div className="mx-auto max-w-6xl px-4 py-14">
        <Reveal>
          <SectionHeading eyebrow="Our menu" title="Pick your favorites" />
        </Reveal>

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

        <div className="flex flex-wrap items-center justify-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted">Dietary</span>
          <button
            type="button"
            aria-pressed={vegan}
            onClick={() => setVegan((v) => !v)}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold ring-1 transition-colors ${
              vegan
                ? 'bg-basil/20 text-basil ring-basil/40'
                : 'bg-surface text-muted ring-line hover:text-cream'
            }`}
          >
            🌱 Vegan
          </button>
          <button
            type="button"
            aria-pressed={glutenFree}
            onClick={() => setGlutenFree((v) => !v)}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold ring-1 transition-colors ${
              glutenFree
                ? 'bg-amber/20 text-amber ring-amber/40'
                : 'bg-surface text-muted ring-line hover:text-cream'
            }`}
          >
            Gluten-free
          </button>
        </div>
      </div>

      {error && <ErrorBox message={error} />}
      {loading && <Spinner />}

      {!loading && products && (
        <>
          {products.length === 0 ? (
            <p className="py-16 text-center text-muted">No items match your search.</p>
          ) : (
            <div ref={gridTop} className="scroll-mt-24">
              <div className="mt-10 mb-8">
                <Pagination page={current} pageCount={pageCount} onChange={goTo} />
              </div>

              <div className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-3">
                {pageItems.map((p, i) => (
                  <Reveal key={p.id} delay={(i % 3) * 90} className="h-full">
                    <ProductCard product={p} />
                  </Reveal>
                ))}
              </div>

              <div className="mt-10">
                <Pagination page={current} pageCount={pageCount} onChange={goTo} />
              </div>
            </div>
          )}
        </>
      )}
      </div>
    </div>
  )
}
