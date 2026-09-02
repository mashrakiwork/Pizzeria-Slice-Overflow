import { useTranslation } from 'react-i18next'
import { ChevronIcon } from './Icons'

// Page navigation shared by the top and bottom of a list. Both instances are
// driven by the same `page`/`onChange`, so they stay in sync for free.
//
// The row always anchors the first and last page, with a window of ±SIBLINGS
// around the current page in between and `…` gaps for anything skipped, e.g.
// page 7 of 20 -> 1 … 5 6 7 8 9 … 20. So a 100+ page list stays compact while
// you can always jump to the ends.
const SIBLINGS = 2

function pageWindow(page: number, total: number): (number | 'gap')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  const left = Math.max(2, page - SIBLINGS)
  const right = Math.min(total - 1, page + SIBLINGS)
  const out: (number | 'gap')[] = [1]
  if (left > 2) out.push('gap')
  for (let p = left; p <= right; p++) out.push(p)
  if (right < total - 1) out.push('gap')
  out.push(total)
  return out
}

export default function Pagination({
  page,
  pageCount,
  onChange,
}: {
  page: number
  pageCount: number
  onChange: (page: number) => void
}) {
  const { t } = useTranslation()
  if (pageCount <= 1) return null

  const btn =
    'tabular grid h-9 min-w-9 place-items-center rounded-xl px-3 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40'

  return (
    <nav className="flex items-center justify-center gap-1.5" aria-label={t('a11y.pagination')}>
      <button
        type="button"
        className={`${btn} bg-surface text-cream ring-1 ring-line hover:enabled:text-flame`}
        onClick={() => onChange(page - 1)}
        disabled={page === 1}
        aria-label={t('a11y.previousPage')}
      >
        {/* A mirroring icon, not a "‹" character. The literal points left in
          * every language, so on a Hebrew page "previous" pointed at the next
          * page and "next" at the previous one. */}
        <ChevronIcon size={16} className="rotate-180" />
      </button>

      {pageWindow(page, pageCount).map((item, i) =>
        item === 'gap' ? (
          <span key={`gap-${i}`} className="grid h-9 w-9 place-items-center text-muted">
            …
          </span>
        ) : (
          <button
            key={item}
            type="button"
            onClick={() => onChange(item)}
            aria-current={item === page ? 'page' : undefined}
            className={`${btn} ${
              item === page
                ? 'bg-gradient-to-br from-flame to-ember text-white shadow-glow'
                : 'bg-surface text-muted ring-1 ring-line hover:text-cream'
            }`}
          >
            {item}
          </button>
        ),
      )}

      <button
        type="button"
        className={`${btn} bg-surface text-cream ring-1 ring-line hover:enabled:text-flame`}
        onClick={() => onChange(page + 1)}
        disabled={page === pageCount}
        aria-label={t('a11y.nextPage')}
      >
        <ChevronIcon size={16} />
      </button>
    </nav>
  )
}
