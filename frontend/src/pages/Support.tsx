import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { SectionHeading } from '../components/StateBlocks'

// Keys, not prose. The answers are long enough that inlining them here in one
// language is exactly how a page ends up permanently untranslatable.
const FAQ_KEYS = ['tracking', 'account', 'deals', 'customize'] as const

function Faq({ question, answer }: { question: string; answer: string }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="card">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-5 py-4 text-start font-semibold text-cream"
      >
        {question}
        <span className={`shrink-0 text-flame transition-transform ${open ? 'rotate-45' : ''}`}>
          ＋
        </span>
      </button>
      {open && <p className="px-5 pb-5 text-muted">{answer}</p>}
    </div>
  )
}

const inputClass =
  'w-full rounded-xl bg-raise px-4 py-3 text-cream outline-none ring-1 ring-line transition-colors placeholder:text-muted focus:ring-2 focus:ring-flame'

export default function Support() {
  const { t } = useTranslation()
  const [sent, setSent] = useState(false)

  return (
    <div className="mx-auto max-w-4xl px-4 py-14">
      <SectionHeading eyebrow={t('support.eyebrow')} title={t('support.title')} />

      <div className="mt-10 grid gap-10 md:grid-cols-2">
        <div>
          <h3 className="font-display text-2xl font-bold">{t('support.faqTitle')}</h3>
          <div className="mt-4 space-y-3">
            {FAQ_KEYS.map((key) => (
              <Faq
                key={key}
                question={t(`support.faq.${key}.q`)}
                answer={t(`support.faq.${key}.a`)}
              />
            ))}
          </div>
        </div>

        <div>
          <h3 className="font-display text-2xl font-bold">{t('support.contactTitle')}</h3>
          {sent ? (
            <div className="mt-4 rounded-2xl bg-basil/10 p-6 text-center text-basil ring-1 ring-basil/25">
              ✅ {t('support.sent')}
            </div>
          ) : (
            <form
              className="mt-4 space-y-4"
              onSubmit={(e) => {
                e.preventDefault()
                setSent(true)
              }}
            >
              <input required placeholder={t('support.yourName')} className={inputClass} />
              <input
                required
                type="email"
                placeholder={t('support.yourEmail')}
                className={inputClass}
              />
              <textarea
                required
                rows={4}
                placeholder={t('support.message')}
                className={inputClass}
              />
              <button type="submit" className="btn btn-primary w-full px-6 py-3">
                {t('support.send')}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
