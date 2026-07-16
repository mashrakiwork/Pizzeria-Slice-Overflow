import { SectionHeading } from '../components/StateBlocks'

export default function About() {
  return (
    <div>
      <section className="bg-gradient-to-br from-charcoal to-tomato-dark py-20 text-center text-crust">
        <div className="mx-auto max-w-3xl px-4">
          <h1 className="font-display text-4xl font-extrabold sm:text-5xl">Our story</h1>
          <p className="mt-4 text-lg text-crust/80">
            A neighborhood oven with a simple belief: great pizza is personal.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-3xl space-y-6 px-4 py-16 text-lg leading-relaxed text-ink-soft">
        <p>
          Forno Rosso started with a second-hand wood oven and a stubborn idea — that everyone
          should be able to build the exact pizza they crave, without compromise. No fixed combos,
          no "sorry, we can't do that." Just fresh dough, real ingredients, and your imagination.
        </p>
        <p>
          Today we hand-stretch every base, simmer our sauce from San Marzano tomatoes, and fire
          each pie at 450°C until the crust blisters just right. The topping bar is yours to
          command.
        </p>
        <blockquote className="border-l-4 border-tomato pl-6 font-display text-2xl italic text-ink">
          "The best pizza is the one you designed yourself."
        </blockquote>
      </div>

      <section className="mx-auto max-w-6xl px-4 pb-16">
        <SectionHeading title="What we stand for" />
        <div className="mt-10 grid gap-6 sm:grid-cols-3">
          {[
            { icon: '🌱', title: 'Fresh, always', text: 'Dough made daily, produce sourced locally.' },
            { icon: '🔥', title: 'Real wood fire', text: 'A proper oven, a proper char, every time.' },
            { icon: '❤️', title: 'Made for you', text: 'Your pizza, your rules — down to the last olive.' },
          ].map((v) => (
            <div key={v.title} className="rounded-2xl bg-white p-6 text-center shadow-warm ring-1 ring-crust-deep">
              <div className="text-4xl">{v.icon}</div>
              <h3 className="mt-3 font-display text-xl font-bold">{v.title}</h3>
              <p className="mt-2 text-sm text-ink-soft">{v.text}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
