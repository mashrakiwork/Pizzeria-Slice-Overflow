import { Link } from 'react-router-dom'

export default function Footer() {
  return (
    <footer className="mt-16 border-t border-crust-deep bg-charcoal text-crust">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-2 md:grid-cols-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-2xl">🍕</span>
            <span className="font-display text-lg font-bold">Forno Rosso</span>
          </div>
          <p className="mt-3 text-sm text-crust/70">
            Wood-fired pizza, built your way. Fresh dough daily, delivered hot.
          </p>
        </div>
        <div>
          <h4 className="font-semibold">Explore</h4>
          <ul className="mt-3 space-y-2 text-sm text-crust/70">
            <li><Link to="/menu" className="hover:text-white">Menu</Link></li>
            <li><Link to="/builder" className="hover:text-white">Build a Pizza</Link></li>
            <li><Link to="/deals" className="hover:text-white">Deals</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="font-semibold">Company</h4>
          <ul className="mt-3 space-y-2 text-sm text-crust/70">
            <li><Link to="/about" className="hover:text-white">About us</Link></li>
            <li><Link to="/support" className="hover:text-white">Support</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="font-semibold">Visit</h4>
          <p className="mt-3 text-sm text-crust/70">
            12 Basil Street<br />Open daily · 11:00–23:00
          </p>
        </div>
      </div>
      <div className="border-t border-white/10 py-4 text-center text-xs text-crust/50">
        © {new Date().getFullYear()} Forno Rosso · A portfolio project. Not a real restaurant.
      </div>
    </footer>
  )
}
