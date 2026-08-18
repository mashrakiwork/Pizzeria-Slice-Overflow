import { SectionHeading } from '../components/StateBlocks'

const ABOUT_IMG =
  'https://images.unsplash.com/photo-1590947132387-155cc02f3212?auto=format&fit=crop&w=1600&q=75'

export default function About() {
  return (
    <div>
      <section className="relative overflow-hidden">
        <img src={ABOUT_IMG} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-ink/80" />
        <div className="absolute inset-0 bg-gradient-to-b from-ink/40 via-transparent to-ink" />
        <div className="relative mx-auto max-w-3xl px-4 py-24 text-center">
          <h1 className="font-display text-4xl font-extrabold sm:text-5xl">Our story</h1>
          <p className="mt-4 text-lg text-muted">
            A neighborhood oven with a simple belief: great pizza is personal.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-3xl space-y-6 px-4 py-16 text-lg leading-relaxed text-muted">
        <p>
          SliceOverflow started with a second-hand wood oven and a stubborn idea, that everyone
          should be able to build the exact pizza they crave, without compromise. No fixed combos,
          no "sorry, we can't do that." Just fresh dough, real ingredients, and your imagination.
        </p>
        <p>
          Today we hand-stretch every base, simmer our sauce from San Marzano tomatoes, and fire
          each pie at 450°C until the crust blisters just right. The topping bar is yours to
          command.
        </p>
        <blockquote className="border-l-4 border-flame pl-6 font-display text-2xl italic text-cream">
          "The best pizza is the one you designed yourself."
        </blockquote>
      </div>

      <section className="mx-auto max-w-6xl px-4 pb-20">
        <SectionHeading title="What we stand for" />
        <div className="mt-10 grid gap-6 sm:grid-cols-3">
          {[
            { icon: '🌱', title: 'Fresh, always', text: 'Dough made daily, produce sourced locally.' },
            { icon: '🔥', title: 'Real wood fire', text: 'A proper oven, a proper char, every time.' },
            { icon: '❤️', title: 'Made for you', text: 'Your pizza, your rules, down to the last olive.' },
          ].map((v) => (
            <div key={v.title} className="card hover-lift p-6 text-center">
              <div className="text-4xl">{v.icon}</div>
              <h3 className="mt-3 font-display text-xl font-bold">{v.title}</h3>
              <p className="mt-2 text-sm text-muted">{v.text}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
