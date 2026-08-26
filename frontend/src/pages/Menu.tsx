import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ChipButton } from '../components/Chip'
import { SearchIcon } from '../components/Icons'
import Pagination from '../components/Pagination'
import ProductCard from '../components/ProductCard'
import Reveal from '../components/Reveal'
import { ErrorBox, SectionHeading, Spinner } from '../components/StateBlocks'
import { api } from '../lib/api'
import { useFetch } from '../lib/useFetch'

// 3 cards per row × 4 rows on desktop.
const PER_PAGE = 12

export default function Menu() {
  const { t, i18n } = useTranslation()
  // Menu copy is translated server-side, so the language is a fetch input:
  // switching it has to re-request, not just re-render the previous payload.
  const lang = i18n.resolvedLanguage
  const [category, setCategory] = useState<string>('')
  const [search, setSearch] = useState('')
  const [vegan, setVegan] = useState(false)
  const [glutenFree, setGlutenFree] = useState(false)
  const [page, setPage] = useState(1)
  const gridTop = useRef<HTMLDivElement>(null)

  const { data: categories } = useFetch(() => api.categories(), [lang])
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
    [category, search, vegan, glutenFree, lang],
  )

  const tabs = [{ slug: '', name: t('menu.all') }, ...(categories ?? [])]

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
      {/* One soft pool of light behind the header. No linear ramp: a wide
        * gradient across a near-black page is what shows as banding. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[27.5rem]" aria-hidden="true">
        <div className="absolute start-1/2 top-[-12rem] h-80 w-[30rem] -translate-x-1/2 rounded-full bg-white/[0.05] blur-3xl" />
      </div>

      <div className="mx-auto max-w-shell px-4 py-12">
        <Reveal>
          <SectionHeading eyebrow={t('menu.eyebrow')} title={t('menu.title')} />
        </Reveal>

        {/* Search first: on a phone it is the fastest route to a known item,
         * so it fills the width there. Past that it is capped and centred -
         * a full-shell input reads as a page-wide banner rather than a field,
         * and lines up with the category rail underneath. */}
        <div className="mx-auto mt-8 max-w-xl">
          <label className="relative block">
            <span className="sr-only">{t('menu.search')}</span>
            <SearchIcon
              size={18}
              className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-muted"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('menu.searchPlaceholder')}
              className="w-full rounded-full bg-surface py-3 ps-11 pe-4 text-sm text-cream shadow-warm outline-none ring-1 ring-line transition-colors placeholder:text-muted focus:ring-2 focus:ring-flame"
            />
          </label>
        </div>

        {/* Category rail. Scrolls horizontally on a phone rather than wrapping
         * into three ragged rows.
         *
         * `overflow-x: auto` also computes overflow-y to auto, so the box
         * clips vertically too, which cropped the active pill's glow flat.
         * The py-3/-my-3 pair gives the shadow room inside the scroller and
         * then takes the space back out of the layout, and past sm the rail
         * wraps instead of scrolling so nothing is clipped at all. */}
        <div className="no-scrollbar -mx-4 -my-3 mt-1 flex gap-2 overflow-x-auto px-4 py-3 sm:mx-0 sm:flex-wrap sm:justify-center sm:overflow-visible sm:px-0">
          {tabs.map((tab) => (
            <button
              key={tab.slug || 'all'}
              type="button"
              onClick={() => setCategory(tab.slug)}
              className={`shrink-0 rounded-full px-5 py-2 text-sm font-semibold transition-colors ${
                category === tab.slug
                  ? 'bg-gradient-to-br from-flame to-ember text-white shadow-glow'
                  : 'bg-surface text-muted ring-1 ring-line hover:text-cream'
              }`}
            >
              {tab.name}
            </button>
          ))}
        </div>

        {/* Dietary filters. These render through the same Chip as the badges on
         * the cards, so an active "Vegan" filter is exactly the green of the
         * "Vegan" badge it selects for. */}
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted">
            {t('menu.dietary')}
          </span>
          <ChipButton tone="vegan" active={vegan} onClick={() => setVegan((v) => !v)}>
            🌱 {t('menu.vegan')}
          </ChipButton>
          <ChipButton tone="gf" active={glutenFree} onClick={() => setGlutenFree((v) => !v)}>
            {t('menu.glutenFree')}
          </ChipButton>
        </div>

        {error && <ErrorBox message={error} />}
        {loading && <Spinner />}

        {!loading && products && (
          <>
            {products.length === 0 ? (
              <p className="py-16 text-center text-muted">{t('menu.noResults')}</p>
            ) : (
              <div ref={gridTop} className="scroll-mt-24">
                <div className="mb-8 mt-10">
                  <Pagination page={current} pageCount={pageCount} onChange={goTo} />
                </div>

                <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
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
