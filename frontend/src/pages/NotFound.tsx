import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

export default function NotFound() {
  const { t } = useTranslation()

  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <div className="text-6xl">🍕</div>
      <h1 className="mt-4 font-display text-4xl font-bold">{t('notFound.title')}</h1>
      <p className="mt-3 text-muted">{t('notFound.text')}</p>
      <Link to="/menu" className="btn btn-primary mt-6 px-6 py-3">
        {t('notFound.cta')}
      </Link>
    </div>
  )
}
