import { useTranslation } from 'react-i18next'
import { SectionHeading } from '../components/StateBlocks'

const ABOUT_IMG =
  'https://images.unsplash.com/photo-1590947132387-155cc02f3212?auto=format&fit=crop&w=1600&q=75'

const VALUES = [
  { icon: '🌱', key: 'fresh' },
  { icon: '🔥', key: 'fire' },
  { icon: '❤️', key: 'you' },
] as const

export default function About() {
  const { t } = useTranslation()

  return (
    <div>
      <section className="relative overflow-hidden">
        <img src={ABOUT_IMG} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-ink/80" />
        <div className="absolute inset-0 bg-gradient-to-b from-ink/40 via-transparent to-ink" />
        <div className="relative mx-auto max-w-3xl px-4 py-24 text-center">
          <h1 className="font-display text-4xl font-extrabold sm:text-5xl">{t('about.title')}</h1>
          <p className="mt-4 text-lg text-muted">{t('about.lede')}</p>
        </div>
      </section>

      <div className="mx-auto max-w-3xl space-y-6 px-4 py-16 text-lg leading-relaxed text-muted">
        <p>{t('about.para1')}</p>
        <p>{t('about.para2')}</p>
        {/* border-s, not border-l: the accent rule belongs on the side the
          * paragraph starts from, which flips with the language. */}
        <blockquote className="border-s-4 border-flame ps-6 font-display text-2xl italic text-cream">
          {t('about.quote')}
        </blockquote>
      </div>

      <section className="mx-auto max-w-shell px-4 pb-20">
        <SectionHeading title={t('about.valuesTitle')} />
        <div className="mt-10 grid gap-6 sm:grid-cols-3">
          {VALUES.map((v) => (
            <div key={v.key} className="card hover-lift p-6 text-center">
              <div className="text-4xl">{v.icon}</div>
              <h3 className="mt-3 font-display text-xl font-bold">
                {t(`about.values.${v.key}.title`)}
              </h3>
              <p className="mt-2 text-sm text-muted">{t(`about.values.${v.key}.text`)}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
