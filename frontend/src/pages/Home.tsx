import { Link } from 'react-router-dom'
import Carousel from '../components/Carousel'
import DealCard from '../components/DealCard'
import ProductCard from '../components/ProductCard'
import Reveal from '../components/Reveal'
import { SectionHeading, Spinner } from '../components/StateBlocks'
import { api } from '../lib/api'
import { useFetch } from '../lib/useFetch'

const HERO_POSTER =
  'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=2000&q=75'

// Free-stock pizza clip served from /public/videos. Until the file is added the
// <video> simply shows the poster image, so the hero never looks broken.
const HERO_VIDEO = '/videos/hero.mp4'

function Hero() {
  return (
    <section className="relative min-h-[88vh] overflow-hidden">
      <video
        className="absolute inset-0 h-full w-full object-cover"
        poster={HERO_POSTER}
        autoPlay
        muted
        loop
        playsInline
        preload="metadata"
      >
        <source src={HERO_VIDEO} type="video/mp4" />
      </video>
      {/* Legibility overlays: darken left for text, fade bottom into the page. */}
      <div className="absolute inset-0 bg-gradient-to-r from-night via-night/85 to-night/20" />
      <div className="absolute inset-0 bg-gradient-to-t from-night via-transparent to-night/40" />
      {/* Slow-drifting warm glow. */}
      <div className="animate-drift pointer-events-none absolute -left-32 top-1/3 h-96 w-96 rounded-full bg-orange/20 blur-3xl" />

      <div className="relative mx-auto flex min-h-[88vh] max-w-6xl flex-col justify-center px-4 py-24">
        <span className="animate-fade-up inline-flex w-fit items-center gap-2 rounded-full border border-line bg-surface/60 px-4 py-1.5 text-sm font-medium backdrop-blur">
          🔥 Wood-fired · fresh dough daily
        </span>
        <h1
          className="animate-fade-up mt-6 max-w-2xl font-display text-5xl font-extrabold leading-[1.05] sm:text-7xl"
          style={{ animationDelay: '0.1s' }}
        >
          Pizza, built<br />
          <span className="text-gradient">exactly</span> your way.
        </h1>
        <p
          className="animate-fade-up mt-6 max-w-lg text-lg text-muted"
          style={{ animationDelay: '0.2s' }}
        >
          Hand-stretched bases, San Marzano tomatoes, and a topping bar that's all yours.
          Pick a pizza, make it yours, we'll fire it to order.
        </p>
        <div
          className="animate-fade-up mt-9 flex flex-wrap gap-3"
          style={{ animationDelay: '0.3s' }}
        >
          <Link to="/menu" className="btn-primary shine rounded-full px-7 py-3.5 font-semibold">
            Order now
          </Link>
          <Link
            to="/deals"
            className="rounded-full border border-line bg-surface/50 px-7 py-3.5 font-semibold text-cream backdrop-blur transition-colors hover:bg-surface"
          >
            View deals
          </Link>
        </div>

        <dl
          className="animate-fade-up mt-14 flex flex-wrap gap-x-10 gap-y-4 text-sm"
          style={{ animationDelay: '0.4s' }}
        >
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

      {/* Fade the hero into the page below — no hard edge. */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-b from-transparent to-night" />
    </section>
  )
}

function FeaturedDeals() {
  const { data: deals, loading } = useFetch(() => api.deals(), [])
  if (loading) return <Spinner />
  if (!deals || deals.length === 0) return null

  return (
    <section className="band band-warm">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:py-24">
        <Reveal>
          <SectionHeading
            eyebrow="Limited time"
            title="Today's hot deals"
            subtitle="Grab them before the timer runs out — offers appear and expire automatically."
          />
        </Reveal>
        <Reveal delay={120} className="mt-10">
          <Carousel>
            {deals.map((deal) => (
              <DealCard key={deal.id} deal={deal} />
            ))}
          </Carousel>
        </Reveal>
      </div>
    </section>
  )
}

function SignaturePizzas() {
  const { data: pizzas, loading } = useFetch(() => api.products({ category: 'pizzas' }), [])
  if (loading) return <Spinner />
  if (!pizzas) return null

  return (
    <section className="band band-deep">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:py-24">
        <Reveal>
          <SectionHeading eyebrow="Fan favorites" title="Our signature pizzas" />
        </Reveal>
        <Reveal delay={120} className="mt-10">
          <Carousel>
            {pizzas.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </Carousel>
        </Reveal>
        <Reveal delay={200} className="mt-10 text-center">
          <Link
            to="/menu"
            className="rounded-full border border-line px-7 py-3 font-semibold text-cream transition-colors hover:bg-orange hover:text-charcoal"
          >
            See the full menu
          </Link>
        </Reveal>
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
    <section className="mx-auto max-w-6xl px-4 py-16 sm:py-24">
      <Reveal>
        <SectionHeading title="How it works" />
      </Reveal>
      <div className="mt-10 grid gap-6 sm:grid-cols-3">
        {steps.map((s, i) => (
          <Reveal key={s.title} delay={i * 120}>
            <div className="hover-lift relative h-full rounded-2xl bg-surface p-7 text-center shadow-warm ring-1 ring-line">
              <span className="absolute right-4 top-3 font-display text-5xl font-bold text-line">
                {i + 1}
              </span>
              <div
                className="animate-float text-4xl"
                style={{ animationDelay: `${i * 0.6}s` }}
              >
                {s.icon}
              </div>
              <h3 className="mt-3 font-display text-xl font-bold">{s.title}</h3>
              <p className="mt-2 text-sm text-muted">{s.text}</p>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  )
}

function CraftBand() {
  return (
    <section className="relative overflow-hidden">
      <video
        className="absolute inset-0 h-full w-full object-cover"
        autoPlay
        muted
        loop
        playsInline
        preload="none"
      >
        <source src="/videos/making.mp4" type="video/mp4" />
      </video>
      {/* Darken for text + fade top/bottom into the page so it blends seamlessly. */}
      <div className="absolute inset-0 bg-night/65" />
      <div className="absolute inset-0 bg-gradient-to-b from-night via-night/30 to-night" />

      <div className="relative mx-auto max-w-4xl px-4 py-20 text-center sm:py-28">
        <Reveal>
          <p className="text-sm font-semibold uppercase tracking-wider text-orange">
            By hand, every time
          </p>
          <h2 className="mt-2 font-display text-4xl font-bold sm:text-5xl">
            Hand-tossed, wood-fired, yours.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-lg text-muted">
            Dough spun to order, a 450°C wood fire, San Marzano tomatoes. Every pizza is
            made the slow way — fast.
          </p>
          <Link
            to="/menu"
            className="btn-primary shine mt-8 inline-block rounded-full px-8 py-3.5 font-semibold"
          >
            Build yours
          </Link>
        </Reveal>
      </div>
    </section>
  )
}

function CtaBand() {
  return (
    <section className="mx-auto max-w-6xl px-4 pb-24">
      <Reveal>
        <div className="warm-radial relative overflow-hidden rounded-3xl border border-line bg-surface px-6 py-16 text-center">
          <div className="animate-drift pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-tomato/20 blur-3xl" />
          <div className="relative">
            <h2 className="font-display text-3xl font-bold sm:text-4xl">Hungry yet?</h2>
            <p className="mx-auto mt-3 max-w-md text-muted">
              Your perfect pizza is a few taps away. No account needed to order.
            </p>
            <Link
              to="/menu"
              className="btn-primary shine mt-7 inline-block rounded-full px-8 py-3.5 font-semibold"
            >
              Start your order
            </Link>
          </div>
        </div>
      </Reveal>
    </section>
  )
}

export default function Home() {
  return (
    <>
      <Hero />
      <FeaturedDeals />
      <SignaturePizzas />
      <CraftBand />
      <HowItWorks />
      <CtaBand />
    </>
  )
}
