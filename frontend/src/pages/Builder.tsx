import { Link } from 'react-router-dom'

export default function Builder() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-24 text-center">
      <div className="text-6xl">🍕🎨</div>
      <h1 className="mt-4 font-display text-3xl font-bold">Pizza Builder</h1>
      <p className="mt-3 text-ink-soft">
        The interactive builder — pick a base, drop on toppings, and watch them appear on your
        pizza with the price updating live — is coming in the next build step.
      </p>
      <Link
        to="/menu"
        className="mt-6 inline-block rounded-full bg-tomato px-6 py-3 font-semibold text-white"
      >
        Browse pizzas meanwhile
      </Link>
    </div>
  )
}
