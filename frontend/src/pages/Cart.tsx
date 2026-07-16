import { Link } from 'react-router-dom'

export default function Cart() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-24 text-center">
      <div className="text-6xl">🛒</div>
      <h1 className="mt-4 font-display text-3xl font-bold">Your cart</h1>
      <p className="mt-3 text-ink-soft">
        The cart, saved items, delivery details and checkout are coming in an upcoming build step.
      </p>
      <Link
        to="/menu"
        className="mt-6 inline-block rounded-full bg-tomato px-6 py-3 font-semibold text-white"
      >
        Start an order
      </Link>
    </div>
  )
}
