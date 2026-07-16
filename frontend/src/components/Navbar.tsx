import { Link, NavLink } from 'react-router-dom'
import { useCart } from '../lib/cart'
import Logo from './Logo'

const links = [
  { to: '/menu', label: 'Menu' },
  { to: '/deals', label: 'Deals' },
  { to: '/about', label: 'About' },
  { to: '/support', label: 'Support' },
]

export default function Navbar() {
  const { count } = useCart()
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-night/80 backdrop-blur-md">
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link to="/" aria-label="SliceOverflow home">
          <Logo />
        </Link>

        <div className="hidden items-center gap-1 md:flex">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              className={({ isActive }) =>
                `rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                  isActive ? 'bg-orange/15 text-orange' : 'text-muted hover:text-cream'
                }`
              }
            >
              {l.label}
            </NavLink>
          ))}
        </div>

        <Link
          to="/cart"
          className="relative flex items-center gap-2 rounded-full bg-orange px-4 py-2 text-sm font-semibold text-charcoal shadow-warm transition-transform hover:scale-105"
        >
          <span>🛒</span>
          <span className="hidden sm:inline">Cart</span>
          {count > 0 && (
            <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-tomato px-1 text-xs font-bold text-white">
              {count}
            </span>
          )}
        </Link>
      </nav>
    </header>
  )
}
