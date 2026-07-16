import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <div className="text-6xl">🍕</div>
      <h1 className="mt-4 font-display text-4xl font-bold">404 — Slice not found</h1>
      <p className="mt-3 text-muted">This page went out for delivery and never came back.</p>
      <Link
        to="/"
        className="mt-6 inline-block rounded-full bg-orange px-6 py-3 font-semibold text-charcoal"
      >
        Back home
      </Link>
    </div>
  )
}
