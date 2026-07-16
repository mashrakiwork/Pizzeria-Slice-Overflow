import { Link, NavLink } from 'react-router-dom'

const links = [
  { to: '/menu', label: 'Menu' },
  { to: '/builder', label: 'Build a Pizza' },
  { to: '/deals', label: 'Deals' },
  { to: '/about', label: 'About' },
  { to: '/support', label: 'Support' },
]

export default function Navbar() {
  return (
    <header className="sticky top-0 z-40 border-b border-crust-deep bg-crust/90 backdrop-blur">
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link to="/" className="flex items-center gap-2 text-ink">
          <span className="text-2xl">🍕</span>
          <span className="font-display text-xl font-extrabold tracking-tight">
            Forno <span className="text-tomato">Rosso</span>
          </span>
        </Link>

        <div className="hidden items-center gap-1 md:flex">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              className={({ isActive }) =>
                `rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                  isActive ? 'bg-tomato/10 text-tomato' : 'text-ink-soft hover:text-ink'
                }`
              }
            >
              {l.label}
            </NavLink>
          ))}
        </div>

        <Link
          to="/cart"
          className="flex items-center gap-2 rounded-full bg-tomato px-4 py-2 text-sm font-semibold text-white shadow-warm transition-transform hover:scale-105"
        >
          <span>🛒</span>
          <span className="hidden sm:inline">Cart</span>
        </Link>
      </nav>
    </header>
  )
}
