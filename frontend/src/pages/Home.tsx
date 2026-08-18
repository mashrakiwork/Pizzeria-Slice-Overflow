import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import Carousel from '../components/Carousel'
import DealCard from '../components/DealCard'
import { ClockIcon, FlameIcon } from '../components/Icons'
import ProductCard from '../components/ProductCard'
import Reveal from '../components/Reveal'
import HeroStage from '../components/hero/HeroStage'
import { SectionHeading, Spinner } from '../components/StateBlocks'
import { api } from '../lib/api'
import { useFetch } from '../lib/useFetch'

/**
 * The hero is a scroll track with a sticky stage inside it. Scrolling the track
 * scrubs the 3D scene (see hero/PizzaScene) while the copy stays put, so the
 * page opens with something to *do* rather than something to read.
 *
 * The track is deliberately short, one screen of scrolling closes the box.
 * A longer one gives the animation room to breathe, but it also holds the
 * visitor hostage above the fold: the point is a flourish on the way past, not
 * a section to get through. Smoothness comes from easing the scrubbed value in
 * the render loop rather than from making people scroll further.
 *
 * A phone gets the same scene and the same scrub, just laid out for the
 * screen it is on: stacked instead of side by side, and pinned to the *small*
 * viewport height so the collapsing browser chrome cannot resize the stage
 * mid-animation. Only devices that asked for reduced motion, measured slow, or
 * cannot do WebGL fall back to the still.
 */
const TRACK_VH = 200

function Hero() {
  // Read the topping count off the menu rather than hard-coding it: a number
  // typed into the copy goes stale the first time the menu changes, and
  // nothing tells you it has.
  const { data: toppings } = useFetch(() => api.toppings(), [])
  const trackRef = useRef<HTMLElement>(null)
  // The scene reads this every frame. Keeping it in a ref rather than state
  // means scrolling never re-renders React, one number, written in place.
  const progressRef = useRef(0)

  useEffect(() => {
    let raf = 0
    const update = () => {
      raf = 0
      const track = trackRef.current
      if (!track) return
      const rect = track.getBoundingClientRect()
      const scrollable = rect.height - window.innerHeight
      progressRef.current =
        scrollable <= 0 ? 0 : Math.min(1, Math.max(0, -rect.top / scrollable))
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      if (raf) cancelAnimationFrame(raf)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  return (
    <section ref={trackRef} className="relative" style={{ height: `${TRACK_VH}vh` }}>
      {/* Pinned to 100svh, not 100vh: on a phone, 100vh is the height with the
        * browser chrome hidden, so the stage would be taller than the screen
        * until the URL bar collapsed. svh is the stable one.
        *
        * The top padding reserves the floating header so the headline cannot
        * slide under the logo. The scroll hint below is a normal flex child
        * rather than an absolutely positioned one: as an overlay it collided
        * with the stats whenever the copy grew, and reserving space for it by
        * hand only works until the copy changes again. */}
      <div className="sticky top-0 flex h-[100svh] flex-col overflow-hidden pt-[var(--header-h)]">
        {/* One soft pool of light behind the scene. A blurred disc, not a
          * linear ramp across the section, large flat ramps are what band. */}
        <div className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute left-[62%] top-1/3 h-[30rem] w-[30rem] -translate-x-1/2 rounded-full bg-white/[0.05] blur-3xl" />
        </div>

        {/* Flex on a phone, grid side-by-side from md up.
          *
          * Flex specifically, because the scene has to be the thing that gives
          * up height on a short screen: `flex-1 min-h-0` shrinks below its
          * content, whereas a grid `1fr` row kept winning against the copy's
          * auto row and pushed the stats off the bottom of the stage. The copy
          * is `shrink-0`, so text is never the part that gets squeezed. */}
        <div className="mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col gap-3 px-4 md:grid md:grid-cols-2 md:items-center md:gap-8">
          {/* pb on the phone is deliberate slack. Flex sizes this column from an
            * intrinsic measurement that comes out ~22px short of what it
            * finally renders, so without a cushion the last line of stats
            * creeps into the scroll hint below. */}
          <div className="relative z-10 order-2 shrink-0 pb-6 text-center md:order-1 md:pb-0 md:text-left">
            <span className="animate-fade-up inline-flex items-center gap-2 rounded-full bg-surface/70 px-4 py-1.5 text-sm font-medium text-cream ring-1 ring-line backdrop-blur">
              <FlameIcon size={15} className="text-flame" />
              Wood-fired · fresh dough daily
            </span>

            <h1
              className="animate-fade-up mt-4 font-display text-[2.1rem] font-extrabold leading-[1.04] sm:text-5xl lg:text-7xl"
              style={{ animationDelay: '0.1s' }}
            >
              Pizza, built
              <br />
              <span className="text-gradient">exactly</span> your way.
            </h1>

            <p
              className="animate-fade-up mx-auto mt-3 max-w-md text-sm text-muted sm:text-base md:mt-5 md:text-lg md:mx-0"
              style={{ animationDelay: '0.2s' }}
            >
              Hand-stretched bases, San Marzano tomatoes, and a topping bar that's all
              yours. Pick a pizza, make it yours, we'll fire it to order.
            </p>

            <div
              className="animate-fade-up mt-5 flex flex-wrap justify-center gap-3 md:mt-7 md:justify-start"
              style={{ animationDelay: '0.3s' }}
            >
              <Link to="/menu" className="btn btn-primary shine px-7 py-3.5">
                Order now
              </Link>
              <Link to="/deals" className="btn btn-secondary px-7 py-3.5">
                View deals
              </Link>
            </div>

            {/* A fixed three-column grid on a phone rather than a wrapping row.
              * Wrapping made this the wrong height: flex measures a child's
              * intrinsic height before it knows the final width, so the row
              * that later wrapped to two lines was budgeted as one and the
              * stats spilled past everything below them. Three columns cannot
              * wrap, so the measurement is right the first time. */}
            <dl
              className="animate-fade-up mt-6 grid grid-cols-3 gap-x-3 text-center text-xs [@media(max-height:43.75em)]:hidden md:mt-10 md:flex md:gap-x-10 md:text-left md:text-sm"
              style={{ animationDelay: '0.4s' }}
            >
              {[
                ['30 min', 'Average delivery'],
                [toppings ? `${toppings.length}` : '-', 'Fresh toppings'],
                ['450°C', 'Wood-fired oven'],
              ].map(([stat, label]) => (
                <div key={label}>
                  <dt className="font-display text-xl font-bold text-cream md:text-2xl">{stat}</dt>
                  <dd className="text-muted">{label}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="order-1 flex min-h-0 flex-1 items-center justify-center md:order-2 md:flex-none">
            <HeroStage
              progressRef={progressRef}
              interactive
              className="aspect-square h-full max-h-[min(19rem,32svh)] w-auto sm:max-h-[min(22rem,34svh)] md:h-[38rem] md:max-h-none md:w-[38rem] md:-mr-16 lg:h-[44rem] lg:w-[44rem] lg:-mr-28"
            />
          </div>
        </div>

        <span className="pointer-events-none shrink-0 pb-4 pt-1 text-center text-[0.65rem] font-semibold uppercase tracking-[0.3em] text-muted md:pb-6 md:text-xs">
          Scroll to box it up
        </span>
      </div>
    </section>
  )
}

function FeaturedDeals() {
  const { data: deals, loading } = useFetch(() => api.deals(), [])
  if (loading) return <Spinner />
  if (!deals || deals.length === 0) return null

  return (
    <section>
      <div className="mx-auto max-w-6xl px-4 py-14 sm:py-20">
        <Reveal>
          <SectionHeading
            eyebrow="Limited time"
            title="Today's hot deals"
            subtitle="Every offer here is live right now. Each one has to be earned."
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
    <section>
      <div className="mx-auto max-w-6xl px-4 py-14 sm:py-20">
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
          <Link to="/menu" className="btn btn-secondary px-7 py-3">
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
    { icon: '🛵', title: 'Track it', text: 'Watch it leave the oven and follow it to your door.' },
  ]
  return (
    <section className="mx-auto max-w-6xl px-4 py-14 sm:py-20">
      <Reveal>
        <SectionHeading title="How it works" />
      </Reveal>
      <div className="mt-10 grid gap-4 sm:grid-cols-3 sm:gap-6">
        {steps.map((s, i) => (
          <Reveal key={s.title} delay={i * 120}>
            <div className="card hover-lift relative h-full p-6 text-center sm:p-7">
              <span className="absolute right-4 top-3 font-display text-5xl font-bold text-line">
                {i + 1}
              </span>
              <div className="animate-float text-4xl" style={{ animationDelay: `${i * 0.6}s` }}>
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
      <div className="absolute inset-0 bg-ink/70" />
      <div className="absolute inset-0 bg-gradient-to-b from-ink via-ink/25 to-ink" />

      <div className="relative mx-auto max-w-4xl px-4 py-20 text-center sm:py-28">
        <Reveal>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-flame">
            By hand, every time
          </p>
          <h2 className="mt-3 font-display text-3xl font-bold sm:text-5xl">
            Hand-tossed, wood-fired, yours.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-base text-muted sm:text-lg">
            Dough spun to order, a 450°C wood fire, San Marzano tomatoes. Every pizza is
            made the slow way, fast.
          </p>
          <Link to="/menu" className="btn btn-primary shine mt-8 px-8 py-3.5">
            Build yours
          </Link>
        </Reveal>
      </div>
    </section>
  )
}

function CtaBand() {
  return (
    <section className="mx-auto max-w-6xl px-4 pb-20 sm:pb-24">
      <Reveal>
        <div className="warm-radial card relative overflow-hidden px-6 py-14 text-center sm:py-16">
          <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-white/[0.05] blur-3xl" />
          <div className="relative">
            <span className="inline-flex items-center gap-2 rounded-full bg-flame/10 px-3 py-1 text-xs font-semibold text-flame ring-1 ring-flame/25">
              <ClockIcon size={14} /> 30-minute promise
            </span>
            <h2 className="mt-4 font-display text-3xl font-bold sm:text-4xl">Hungry yet?</h2>
            <p className="mx-auto mt-3 max-w-md text-muted">
              Your perfect pizza is a few taps away. No account needed to order.
            </p>
            <Link to="/menu" className="btn btn-primary shine mt-7 px-8 py-3.5">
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
