import { useState } from 'react'
import { SectionHeading } from '../components/StateBlocks'

const faqs = [
  {
    q: 'How do I track my order?',
    a: "Open it from My orders and you'll see exactly where it is, in the oven, with the rider, or at your door, plus a live countdown. We aim to have it with you inside 30 minutes.",
  },
  {
    q: 'Do I need an account to order?',
    a: 'No, you can check out as a guest using just your phone number. Creating an account lets you save your cart and reorder faster.',
  },
  {
    q: 'How do the deals work?',
    a: 'Each offer has a condition, a minimum basket, or a window of the day it runs in. The best applicable one is applied automatically per item at checkout; discounts never stack, and your cart shows the same total the kitchen will charge.',
  },
  {
    q: 'Can I customize any pizza?',
    a: 'Every pizza on the menu can be personalized in the Pizza Builder, add or remove toppings, choose which half or quarter they go on, switch to a gluten-free crust, and watch the price update live.',
  },
]

function Faq({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="card">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between px-5 py-4 text-left font-semibold text-cream"
      >
        {q}
        <span className={`text-flame transition-transform ${open ? 'rotate-45' : ''}`}>＋</span>
      </button>
      {open && <p className="px-5 pb-5 text-muted">{a}</p>}
    </div>
  )
}

const inputClass =
  'w-full rounded-xl bg-raise px-4 py-3 text-cream outline-none ring-1 ring-line transition-colors placeholder:text-muted focus:ring-2 focus:ring-flame'

export default function Support() {
  const [sent, setSent] = useState(false)

  return (
    <div className="mx-auto max-w-4xl px-4 py-14">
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
            <div className="mt-4 rounded-2xl bg-basil/10 p-6 text-center text-basil ring-1 ring-basil/25">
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
              <input required placeholder="Your name" className={inputClass} />
              <input required type="email" placeholder="Email address" className={inputClass} />
              <textarea required rows={4} placeholder="How can we help?" className={inputClass} />
              <button
                type="submit"
                className="btn btn-primary w-full px-6 py-3"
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
