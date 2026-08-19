import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import Logo from './Logo'

// Keys rather than text: the footer renders under every page, so a literal
// here is untranslated on every screen of the site.
const COLUMNS = [
  {
    heading: 'footer.explore',
    links: [
      { to: '/menu', label: 'nav.menu' },
      { to: '/deals', label: 'nav.deals' },
      { to: '/orders', label: 'footer.trackOrder' },
    ],
  },
  {
    heading: 'footer.company',
    links: [
      { to: '/about', label: 'footer.aboutUs' },
      { to: '/support', label: 'nav.support' },
    ],
  },
]

// No fade into the footer, and no separate footer colour. Blending two
// near-identical darks over 100px is exactly the ramp that banded. A single
// hairline separates them, with nothing to quantise.
export default function Footer() {
  const { t } = useTranslation()

  return (
    <footer className="relative mt-16 border-t border-line/60 text-cream">
      <div className="relative mx-auto grid max-w-shell gap-8 px-4 py-12 sm:grid-cols-2 md:grid-cols-4">
        <div className="sm:col-span-2 md:col-span-1">
          <Logo />
          <p className="mt-3 max-w-xs text-sm text-muted">{t('footer.tagline')}</p>
        </div>

        {COLUMNS.map((col) => (
          <div key={col.heading}>
            <h4 className="font-display font-semibold">{t(col.heading)}</h4>
            <ul className="mt-3 space-y-2 text-sm text-muted">
              {col.links.map((l) => (
                <li key={l.to}>
                  <Link to={l.to} className="transition-colors hover:text-flame">
                    {t(l.label)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}

        <div>
          <h4 className="font-display font-semibold">{t('footer.visit')}</h4>
          <p className="mt-3 text-sm text-muted">
            {t('footer.address')}
            <br />
            {t('footer.hours')}
          </p>
        </div>
      </div>

      <div className="border-t border-white/5 py-4 text-center text-xs text-muted">
        <bdi>© {new Date().getFullYear()} SliceOverflow</bdi> · {t('footer.disclaimer')}
      </div>
    </footer>
  )
}
