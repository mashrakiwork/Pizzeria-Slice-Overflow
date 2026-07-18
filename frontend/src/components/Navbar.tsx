import { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { useCart } from '../lib/cart'
import Logo from './Logo'

const links = [
  { to: '/menu', label: 'Menu' },
  { to: '/deals', label: 'Deals' },
  { to: '/about', label: 'About' },
  { to: '/support', label: 'Support' },
]

function AccountMenu() {
  const { user, logout } = useAuth()
  const [open, setOpen] = useState(false)

  if (!user) {
    return (
      <Link to="/login" className="text-sm font-medium text-muted hover:text-cream">
        Sign in
      </Link>
    )
  }

  const label = user.is_guest ? 'Guest' : (user.full_name || user.email?.split('@')[0] || 'Account')

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 rounded-full border border-line px-3 py-1.5 text-sm font-medium text-cream"
      >
        <span className="grid h-6 w-6 place-items-center rounded-full bg-orange text-xs font-bold text-charcoal">
          {label.charAt(0).toUpperCase()}
        </span>
        <span className="hidden max-w-24 truncate sm:inline">{label}</span>
      </button>
      {open && (
        <div
          className="absolute right-0 mt-2 w-44 overflow-hidden rounded-xl border border-line bg-surface py-1 shadow-warm"
          onMouseLeave={() => setOpen(false)}
        >
          <Link to="/orders" onClick={() => setOpen(false)}
            className="block px-4 py-2 text-sm text-cream hover:bg-raise">
            My orders
          </Link>
          <button type="button" onClick={() => { logout(); setOpen(false) }}
            className="block w-full px-4 py-2 text-left text-sm text-tomato hover:bg-raise">
            Sign out
          </button>
        </div>
      )}
    </div>
  )
}

export default function Navbar() {
  const { count } = useCart()
  return (
    <header className="sticky top-0 z-40 bg-night/80 shadow-[0_10px_30px_-24px_rgba(0,0,0,0.9)] backdrop-blur-md">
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

        <div className="flex items-center gap-3">
          <AccountMenu />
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
        </div>
      </nav>
    </header>
  )
}
