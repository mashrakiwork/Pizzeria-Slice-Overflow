import { useState } from 'react'
import { SectionHeading } from '../components/StateBlocks'

const faqs = [
  {
    q: 'How do I track my order?',
    a: 'Once you place an order you\'ll get a confirmation with a live status. Delivery usually takes 30–45 minutes.',
  },
  {
    q: 'Do I need an account to order?',
    a: 'No — you can check out as a guest using just your phone number. Creating an account lets you save your cart and reorder faster.',
  },
  {
    q: 'What payment methods do you accept?',
    a: 'Card payments at checkout, plus cash on delivery in selected areas.',
  },
  {
    q: 'Can I customize any pizza?',
    a: 'Every pizza on the menu can be personalized in the Pizza Builder — add or remove toppings and watch the price update live.',
  },
]

function Faq({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="rounded-xl bg-white ring-1 ring-crust-deep">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between px-5 py-4 text-left font-semibold"
      >
        {q}
        <span className={`transition-transform ${open ? 'rotate-45' : ''}`}>＋</span>
      </button>
      {open && <p className="px-5 pb-5 text-ink-soft">{a}</p>}
    </div>
  )
}

export default function Support() {
  const [sent, setSent] = useState(false)

  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <SectionHeading eyebrow="We're here to help" title="Support" />

      <div className="mt-10 grid gap-10 md:grid-cols-2">
        <div>
          <h3 className="font-display text-2xl font-bold">Frequently asked</h3>
          <div className="mt-4 space-y-3">
            {faqs.map((f) => (
              <Faq key={f.q} {...f} />
            ))}
          </div>
        </div>

        <div>
          <h3 className="font-display text-2xl font-bold">Send us a message</h3>
          {sent ? (
            <div className="mt-4 rounded-xl bg-basil/10 p-6 text-center text-basil">
              ✅ Thanks! We'll get back to you shortly.
            </div>
          ) : (
            <form
              className="mt-4 space-y-4"
              onSubmit={(e) => {
                e.preventDefault()
                setSent(true)
              }}
            >
              <input
                required
                placeholder="Your name"
                className="w-full rounded-lg border border-crust-deep bg-white px-4 py-2.5 outline-none focus:border-tomato"
              />
              <input
                required
                type="email"
                placeholder="Email address"
                className="w-full rounded-lg border border-crust-deep bg-white px-4 py-2.5 outline-none focus:border-tomato"
              />
              <textarea
                required
                rows={4}
                placeholder="How can we help?"
                className="w-full rounded-lg border border-crust-deep bg-white px-4 py-2.5 outline-none focus:border-tomato"
              />
              <button
                type="submit"
                className="w-full rounded-full bg-tomato px-6 py-3 font-semibold text-white transition-transform hover:scale-[1.02]"
              >
                Send message
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
