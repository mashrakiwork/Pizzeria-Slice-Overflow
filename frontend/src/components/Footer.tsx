import { Link } from 'react-router-dom'
import Logo from './Logo'

const COLUMNS = [
  {
    heading: 'Explore',
    links: [
      { to: '/menu', label: 'Menu' },
      { to: '/deals', label: 'Deals' },
      { to: '/orders', label: 'Track an order' },
    ],
  },
  {
    heading: 'Company',
    links: [
      { to: '/about', label: 'About us' },
      { to: '/support', label: 'Support' },
    ],
  },
]

// No fade into the footer, and no separate footer colour. Blending two
// near-identical darks over 100px is exactly the ramp that banded. A single
// hairline separates them, with nothing to quantise.
export default function Footer() {
  return (
    <footer className="relative mt-16 border-t border-line/60 text-cream">
      <div className="relative mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-2 md:grid-cols-4">
        <div className="sm:col-span-2 md:col-span-1">
          <Logo />
          <p className="mt-3 max-w-xs text-sm text-muted">
            Wood-fired pizza, built your way. Fresh dough daily, delivered hot.
          </p>
        </div>

        {COLUMNS.map((col) => (
          <div key={col.heading}>
            <h4 className="font-display font-semibold">{col.heading}</h4>
            <ul className="mt-3 space-y-2 text-sm text-muted">
              {col.links.map((l) => (
                <li key={l.to}>
                  <Link to={l.to} className="transition-colors hover:text-flame">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}

        <div>
          <h4 className="font-display font-semibold">Visit</h4>
          <p className="mt-3 text-sm text-muted">
            12 Basil Street
            <br />
            Open daily · 11:00–23:00
          </p>
        </div>
      </div>

      <div className="border-t border-white/5 py-4 text-center text-xs text-muted">
        © {new Date().getFullYear()} SliceOverflow · A portfolio project. Not a real restaurant.
      </div>
    </footer>
  )
}
