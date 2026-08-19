import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CURRENCIES, CURRENCY_SYMBOLS, useMoney } from '../lib/money'
import type { CurrencyCode } from '../lib/money'
import { LANGUAGES, LANGUAGE_CODES, changeLanguage, normalizeLanguage } from '../lib/i18n'
import type { Language } from '../lib/i18n'
import { CheckIcon, GlobeIcon } from './Icons'

/**
 * One control for language and currency.
 *
 * They are deliberately not the same setting. Someone reading Hebrew in London
 * still pays in pounds, and switching to Hebrew must not silently reprice
 * their basket, so the two live side by side in one menu rather than being
 * inferred from each other.
 */
export default function LocalePicker({ variant = 'menu' }: { variant?: 'menu' | 'inline' }) {
  const { t, i18n } = useTranslation()
  const { currency, setCurrency } = useMoney()
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)

  const active = normalizeLanguage(i18n.resolvedLanguage ?? i18n.language)

  // A dropdown that only closes on its own trigger is a dropdown that gets
  // left open behind whatever you click next.
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const selectLanguage = (lang: Language) => {
    // Goes through the helper rather than i18n.changeLanguage directly: the
    // catalogue is a lazily-loaded chunk and has to arrive before the switch.
    void changeLanguage(lang)
    setOpen(false)
  }

  const changeCurrency = (code: CurrencyCode) => {
    setCurrency(code)
    setOpen(false)
  }

  // Laid out flat rather than in a dropdown, for the mobile drawer.
  if (variant === 'inline') {
    return (
      <div className="flex flex-col gap-3">
        <Group label={t('nav.language')}>
          {LANGUAGE_CODES.map((code) => (
            <Pill
              key={code}
              selected={code === active}
              onClick={() => selectLanguage(code)}
              lang={LANGUAGES[code].locale}
            >
              {LANGUAGES[code].label}
            </Pill>
          ))}
        </Group>
        <Group label={t('nav.currency')}>
          {CURRENCIES.map((code) => (
            <Pill key={code} selected={code === currency} onClick={() => changeCurrency(code)}>
              <span className="tabular">
                {CURRENCY_SYMBOLS[code]} {code}
              </span>
            </Pill>
          ))}
        </Group>
      </div>
    )
  }

  return (
    <div className="relative" ref={wrapRef}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={t('nav.language')}
        className="flex items-center gap-1.5 rounded-full bg-raise px-2.5 py-2 text-sm font-medium text-cream ring-1 ring-line transition-colors hover:bg-line"
      >
        <GlobeIcon size={18} />
        <span className="tabular hidden text-xs font-semibold uppercase lg:inline">
          <bdi>{active}</bdi> · <bdi>{currency}</bdi>
        </span>
      </button>

      {open && (
        <div
          role="menu"
          className="card absolute end-0 z-50 mt-2 w-56 overflow-hidden p-3"
        >
          <Group label={t('nav.language')}>
            {LANGUAGE_CODES.map((code) => (
              <Pill
                key={code}
                selected={code === active}
                onClick={() => selectLanguage(code)}
                lang={LANGUAGES[code].locale}
              >
                {LANGUAGES[code].label}
              </Pill>
            ))}
          </Group>
          <div className="my-3 border-t border-line" />
          <Group label={t('nav.currency')}>
            {CURRENCIES.map((code) => (
              <Pill key={code} selected={code === currency} onClick={() => changeCurrency(code)}>
                <span className="tabular">
                  {CURRENCY_SYMBOLS[code]} {code}
                </span>
              </Pill>
            ))}
          </Group>
        </div>
      )}
    </div>
  )
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 text-[0.7rem] font-semibold uppercase tracking-wider text-muted">
        {label}
      </p>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  )
}

function Pill({
  selected,
  onClick,
  lang,
  children,
}: {
  selected: boolean
  onClick: () => void
  lang?: string
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      role="menuitemradio"
      aria-checked={selected}
      onClick={onClick}
      lang={lang}
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold transition-colors ${
        selected
          ? 'bg-flame text-charcoal'
          : 'bg-raise text-cream ring-1 ring-line hover:bg-line'
      }`}
    >
      {selected && <CheckIcon size={13} />}
      {children}
    </button>
  )
}
