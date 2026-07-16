import { Link } from 'react-router-dom'
import DealCard from '../components/DealCard'
import ProductCard from '../components/ProductCard'
import { SectionHeading, Spinner } from '../components/StateBlocks'
import { api } from '../lib/api'
import { useFetch } from '../lib/useFetch'

const HERO_IMG =
  'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=2000&q=75'

function Hero() {
  return (
    <section className="relative min-h-[86vh] overflow-hidden">
      <img
        src={HERO_IMG}
        alt="A freshly wood-fired pizza"
        className="absolute inset-0 h-full w-full object-cover"
      />
      {/* Legibility overlays: darken left for text, fade bottom into the page. */}
      <div className="absolute inset-0 bg-gradient-to-r from-night via-night/80 to-night/20" />
      <div className="absolute inset-0 bg-gradient-to-t from-night via-transparent to-night/40" />

      <div className="relative mx-auto flex min-h-[86vh] max-w-6xl flex-col justify-center px-4 py-24">
        <span className="inline-flex w-fit items-center gap-2 rounded-full border border-line bg-surface/60 px-4 py-1.5 text-sm font-medium backdrop-blur">
          🔥 Wood-fired · fresh dough daily
        </span>
        <h1 className="mt-6 max-w-2xl font-display text-5xl font-extrabold leading-[1.05] sm:text-7xl">
          Pizza, built<br />
          <span className="text-orange">exactly</span> your way.
        </h1>
        <p className="mt-6 max-w-lg text-lg text-muted">
          Hand-stretched bases, San Marzano tomatoes, and a topping bar that's all yours.
          Design your slice, we'll fire it to order.
        </p>
        <div className="mt-9 flex flex-wrap gap-3">
          <Link
            to="/builder"
            className="rounded-full bg-orange px-7 py-3.5 font-semibold text-charcoal shadow-warm transition-transform hover:scale-105"
          >
            Build your pizza
          </Link>
          <Link
            to="/menu"
            className="rounded-full border border-line bg-surface/50 px-7 py-3.5 font-semibold text-cream backdrop-blur transition-colors hover:bg-surface"
          >
            Browse the menu
          </Link>
        </div>

        <dl className="mt-14 flex flex-wrap gap-x-10 gap-y-4 text-sm">
          {[
            ['30 min', 'Average delivery'],
            ['19+', 'Fresh toppings'],
            ['450°C', 'Wood-fired oven'],
          ].map(([stat, label]) => (
            <div key={label}>
              <dt className="font-display text-2xl font-bold text-cream">{stat}</dt>
              <dd className="text-muted">{label}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}

function FeaturedDeals() {
  const { data: deals, loading } = useFetch(() => api.deals(), [])
  if (loading) return <Spinner />
  if (!deals || deals.length === 0) return null

  return (
    <section className="mx-auto max-w-6xl px-4 py-20">
      <SectionHeading
        eyebrow="Limited time"
        title="Today's hot deals"
        subtitle="Grab them before the timer runs out — offers appear and expire automatically."
      />
      <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {deals.slice(0, 3).map((deal) => (
          <DealCard key={deal.id} deal={deal} />
        ))}
      </div>
    </section>
  )
}

function SignaturePizzas() {
  const { data: pizzas, loading } = useFetch(() => api.products({ category: 'pizzas' }), [])
  if (loading) return <Spinner />
  if (!pizzas) return null

  return (
    <section className="border-y border-line bg-surface/30">
      <div className="mx-auto max-w-6xl px-4 py-20">
        <SectionHeading eyebrow="Fan favorites" title="Our signature pizzas" />
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {pizzas.slice(0, 3).map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
        <div className="mt-10 text-center">
          <Link
            to="/menu"
            className="rounded-full border border-line px-7 py-3 font-semibold text-cream transition-colors hover:bg-orange hover:text-charcoal"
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
    { icon: '📱', title: 'Order it', text: 'Check out as a guest with just your phone number.' },
    { icon: '🛵', title: 'Devour it', text: 'We fire it fresh and deliver it hot to your door.' },
  ]
  return (
    <section className="mx-auto max-w-6xl px-4 py-20">
      <SectionHeading title="How it works" />
      <div className="mt-10 grid gap-6 sm:grid-cols-3">
        {steps.map((s, i) => (
          <div
            key={s.title}
            className="relative rounded-2xl bg-surface p-7 text-center shadow-warm ring-1 ring-line"
          >
            <span className="absolute right-4 top-3 font-display text-5xl font-bold text-line">
              {i + 1}
            </span>
            <div className="text-4xl">{s.icon}</div>
            <h3 className="mt-3 font-display text-xl font-bold">{s.title}</h3>
            <p className="mt-2 text-sm text-muted">{s.text}</p>
          </div>
        ))}
      </div>
    </section>
  )
}

function CtaBand() {
  return (
    <section className="mx-auto max-w-6xl px-4 pb-24">
      <div className="warm-radial overflow-hidden rounded-3xl border border-line bg-surface px-6 py-14 text-center">
        <h2 className="font-display text-3xl font-bold sm:text-4xl">Hungry yet?</h2>
        <p className="mx-auto mt-3 max-w-md text-muted">
          Your perfect pizza is three taps away. No account needed to order.
        </p>
        <Link
          to="/builder"
          className="mt-7 inline-block rounded-full bg-orange px-8 py-3.5 font-semibold text-charcoal shadow-warm transition-transform hover:scale-105"
        >
          Start building
        </Link>
      </div>
    </section>
  )
}

export default function Home() {
  return (
    <>
      <Hero />
      <FeaturedDeals />
      <SignaturePizzas />
      <HowItWorks />
      <CtaBand />
    </>
  )
}
