// Small shared building blocks for loading / error / empty / heading states.
import { useTranslation } from 'react-i18next'

export function Spinner() {
  const { t } = useTranslation()
  return (
    <div className="flex justify-center py-16" role="status" aria-label={t('states.loading')}>
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-line border-t-flame" />
    </div>
  )
}

export function ErrorBox({ message }: { message: string }) {
  const { t } = useTranslation()
  return (
    <div className="mx-auto my-8 max-w-lg rounded-2xl bg-ember/10 p-5 text-center text-ember ring-1 ring-ember/25">
      <p className="font-semibold">{t('states.error')}</p>
      <p className="mt-1 text-sm">{message}</p>
      <p className="mt-2 text-xs text-muted">{t('states.errorHint')}</p>
    </div>
  )
}

export function SectionHeading({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow?: string
  title: string
  subtitle?: string
}) {
  return (
    <div className="text-center">
      {eyebrow && (
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-flame sm:text-sm">
          {eyebrow}
        </p>
      )}
      <h2 className="mt-2 font-display text-3xl font-bold sm:text-4xl">{title}</h2>
      {subtitle && <p className="mx-auto mt-3 max-w-xl text-sm text-muted sm:text-base">{subtitle}</p>}
    </div>
  )
}
