import { Link } from 'react-router-dom'
import Logo from './Logo'

export default function Footer() {
  return (
    <footer className="relative mt-20 bg-charcoal text-cream">
      {/* Soft warm fade at the top instead of a hard divider line. */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-28 -translate-y-full bg-gradient-to-t from-charcoal to-transparent"
        aria-hidden="true"
      />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-orange/[0.06] to-transparent" />
      <div className="relative mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-2 md:grid-cols-4">
        <div>
          <Logo />
          <p className="mt-3 text-sm text-muted">
            Wood-fired pizza, built your way. Fresh dough daily, delivered hot.
          </p>
        </div>
        <div>
          <h4 className="font-semibold">Explore</h4>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li><Link to="/menu" className="hover:text-orange">Menu</Link></li>
            <li><Link to="/deals" className="hover:text-orange">Deals</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="font-semibold">Company</h4>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li><Link to="/about" className="hover:text-orange">About us</Link></li>
            <li><Link to="/support" className="hover:text-orange">Support</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="font-semibold">Visit</h4>
          <p className="mt-3 text-sm text-muted">
            12 Basil Street<br />Open daily · 11:00–23:00
          </p>
        </div>
      </div>
      <div className="border-t border-white/5 py-4 text-center text-xs text-muted">
        © {new Date().getFullYear()} SliceOverflow · A portfolio project. Not a real restaurant.
      </div>
    </footer>
  )
}
