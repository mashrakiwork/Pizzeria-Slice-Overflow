import { Link } from 'react-router-dom'
import DealCard from '../components/DealCard'
import ProductCard from '../components/ProductCard'
import { SectionHeading, Spinner } from '../components/StateBlocks'
import { api } from '../lib/api'
import { useFetch } from '../lib/useFetch'

function Hero() {
  return (
    <section className="relative overflow-hidden bg-gradient-to-br from-charcoal via-[#2a1a15] to-tomato-dark text-crust">
      <div
        aria-hidden
        className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-amber/20 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-32 -left-24 h-96 w-96 rounded-full bg-tomato/30 blur-3xl"
      />
      <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-20 md:grid-cols-2 md:py-28">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-sm font-medium backdrop-blur">
            🔥 Wood-fired in 90 seconds
          </span>
          <h1 className="mt-5 font-display text-5xl font-extrabold leading-tight sm:text-6xl">
            Pizza, built<br />
            <span className="text-amber">exactly</span> your way.
          </h1>
          <p className="mt-5 max-w-md text-lg text-crust/80">
            Fresh dough made daily, San Marzano tomatoes, and a topping bar that's all yours.
            Order in minutes — delivered hot.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              to="/builder"
              className="rounded-full bg-amber px-6 py-3 font-semibold text-charcoal shadow-warm transition-transform hover:scale-105"
            >
              Build your pizza
            </Link>
            <Link
              to="/menu"
              className="rounded-full bg-white/10 px-6 py-3 font-semibold text-white backdrop-blur transition-colors hover:bg-white/20"
            >
              Browse the menu
            </Link>
          </div>
        </div>

        <div className="relative flex justify-center">
          <div className="flex h-72 w-72 items-center justify-center rounded-full bg-gradient-to-br from-amber/30 to-tomato/20 text-[11rem] shadow-warm ring-8 ring-white/10 sm:h-80 sm:w-80">
            🍕
          </div>
        </div>
      </div>
    </section>
  )
}

function FeaturedDeals() {
  const { data: deals, loading } = useFetch(() => api.deals(), [])
  if (loading) return <Spinner />
  if (!deals || deals.length === 0) return null

  return (
    <section className="mx-auto max-w-6xl px-4 py-16">
      <SectionHeading
        eyebrow="Limited time"
        title="Today's hot deals"
        subtitle="Grab them before the timer runs out — offers update automatically."
      />
      <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {deals.slice(0, 3).map((deal) => (
          <DealCard key={deal.id} deal={deal} />
        ))}
      </div>
    </section>
  )
}

function PopularPizzas() {
  const { data: pizzas, loading } = useFetch(() => api.products({ category: 'pizzas' }), [])
  if (loading) return <Spinner />
  if (!pizzas) return null

  return (
    <section className="bg-crust-deep/40">
      <div className="mx-auto max-w-6xl px-4 py-16">
        <SectionHeading eyebrow="Fan favorites" title="Our signature pizzas" />
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {pizzas.slice(0, 3).map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
        <div className="mt-10 text-center">
          <Link
            to="/menu"
            className="rounded-full bg-ink px-6 py-3 font-semibold text-white transition-colors hover:bg-tomato"
          >
            See the full menu
          </Link>
        </div>
      </div>
    </section>
  )
}

function HowItWorks() {
  const steps = [
    { icon: '🎨', title: 'Build it', text: 'Pick a base and pile on your favorite toppings.' },
    { icon: '🛒', title: 'Order it', text: 'Checkout as a guest with just your phone number.' },
    { icon: '🛵', title: 'Devour it', text: 'We fire it fresh and deliver it hot to your door.' },
  ]
  return (
    <section className="mx-auto max-w-6xl px-4 py-16">
      <SectionHeading title="How it works" />
      <div className="mt-10 grid gap-6 sm:grid-cols-3">
        {steps.map((s) => (
          <div key={s.title} className="rounded-2xl bg-white p-6 text-center shadow-warm ring-1 ring-crust-deep">
            <div className="text-4xl">{s.icon}</div>
            <h3 className="mt-3 font-display text-xl font-bold">{s.title}</h3>
            <p className="mt-2 text-sm text-ink-soft">{s.text}</p>
          </div>
        ))}
      </div>
    </section>
  )
}

export default function Home() {
  return (
    <>
      <Hero />
      <FeaturedDeals />
      <PopularPizzas />
      <HowItWorks />
    </>
  )
}
