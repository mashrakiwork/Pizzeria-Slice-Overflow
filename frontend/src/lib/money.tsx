import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from './api'
import { LANGUAGES, normalizeLanguage } from './i18n'
import type { ExchangeRates } from './types'

/**
 * Currency display.
 *
 * Every price the API returns is in the base currency (USD). Converting for
 * display happens here and only here, so no component ever holds a number
 * whose currency is ambiguous: props are base-currency amounts, and the format
 * helpers are the only thing that turns one into text.
 *
 * The conversion the customer sees is advisory. The server prices the basket
 * again at checkout with its own rates and records what it charged, because a
 * rate that moves between browsing and paying must not change what the order
 * cost. See backend/app/services/fx.py.
 *
 * Formatting goes through `Intl.NumberFormat`, which already knows that a
 * shekel is written ‏₪12.34 for a Hebrew reader and ₪12.34 for an English one,
 * including which side the symbol sits on. Hand-rolling that is how you end up
 * with "$12.34" spelled backwards on an RTL page.
 */

export const CURRENCIES = ['USD', 'ILS', 'EUR', 'GBP'] as const
export type CurrencyCode = (typeof CURRENCIES)[number]

const BASE: CurrencyCode = 'USD'
const STORAGE_KEY = 'sliceoverflow-currency'

/** Symbols for the picker, where an ISO code alone reads like a database dump. */
export const CURRENCY_SYMBOLS: Record<CurrencyCode, string> = {
  USD: '$',
  ILS: '₪',
  EUR: '€',
  GBP: '£',
}

function isCurrency(value: string | null): value is CurrencyCode {
  return !!value && (CURRENCIES as readonly string[]).includes(value)
}

/**
 * First-visit default, from the browser's own region.
 *
 * Someone arriving with an Israeli locale almost certainly wants shekels, and
 * making them hunt for the picker to see a price they can reason about is a
 * worse first impression than guessing. Once they choose, the choice sticks
 * and this is never consulted again.
 */
function detectCurrency(): CurrencyCode {
  const stored = localStorage.getItem(STORAGE_KEY)
  if (isCurrency(stored)) return stored

  const region = new Intl.Locale(navigator.language || 'en-US').maximize().region
  const byRegion: Record<string, CurrencyCode> = {
    IL: 'ILS',
    GB: 'GBP',
    IE: 'EUR',
    DE: 'EUR',
    FR: 'EUR',
    ES: 'EUR',
    IT: 'EUR',
    NL: 'EUR',
    PT: 'EUR',
    AT: 'EUR',
    BE: 'EUR',
  }
  return (region && byRegion[region]) || BASE
}

interface MoneyContextValue {
  currency: CurrencyCode
  setCurrency: (code: CurrencyCode) => void
  /** Convert a base-currency amount into the active currency. */
  convert: (base: number) => number
  /** Format a base-currency amount as text in the active currency. */
  format: (base: number) => string
  /**
   * Format a signed amount, for discounts shown as a negative.
   *
   * Always use this instead of writing a minus in front of `format()`. A bare
   * "−" is a bidi-neutral character: in a right-to-left paragraph the browser
   * reorders it to the far side of the digits, so "−₪6.73" renders as
   * "₪6.73−". Intl places the sign per locale and emits the directional marks
   * that keep it attached.
   */
  formatSigned: (base: number) => string
  /** Format a percentage, sign included, for discount badges. */
  formatPercent: (value: number) => string
  /** Same, rounded to whole units. For thresholds, where cents read as a price. */
  formatThreshold: (base: number) => string
  /** Format an amount already in the given currency (order history). */
  formatIn: (amount: number, currency: string) => string
  /** False while rates are still loading or when the server served stale ones. */
  live: boolean
  rate: number
}

const MoneyContext = createContext<MoneyContextValue | null>(null)

export function MoneyProvider({ children }: { children: ReactNode }) {
  const { i18n } = useTranslation()
  const [currency, setCurrencyState] = useState<CurrencyCode>(detectCurrency)
  const [rates, setRates] = useState<ExchangeRates | null>(null)

  // One fetch for the whole app. A failure is not fatal: rates stay null, the
  // multiplier falls back to 1, and prices render in the base currency rather
  // than the page showing blanks where the money should be.
  useEffect(() => {
    let cancelled = false
    api
      .rates()
      .then((r) => {
        if (!cancelled) setRates(r)
      })
      .catch(() => {
        if (!cancelled) setRates(null)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const setCurrency = useCallback((code: CurrencyCode) => {
    setCurrencyState(code)
    localStorage.setItem(STORAGE_KEY, code)
  }, [])

  const locale = LANGUAGES[normalizeLanguage(i18n.resolvedLanguage ?? i18n.language)].locale
  const rate = rates?.rates[currency] ?? (currency === BASE ? 1 : 1)

  const value = useMemo<MoneyContextValue>(() => {
    const formatter = new Intl.NumberFormat(locale, { style: 'currency', currency })
    const wholeFormatter = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    })
    // exceptZero, so a discount reads "-₪10.47" and a surcharge "+₪2.50",
    // with the sign placed and marked up by Intl in both directions.
    const signedFormatter = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      signDisplay: 'exceptZero',
    })
    const percentFormatter = new Intl.NumberFormat(locale, {
      style: 'percent',
      signDisplay: 'exceptZero',
      maximumFractionDigits: 0,
    })
    const convert = (base: number) => base * rate

    return {
      currency,
      setCurrency,
      convert,
      format: (base) => formatter.format(convert(base)),
      formatSigned: (base) => signedFormatter.format(convert(base)),
      // Intl takes a fraction, so 15% arrives here as the integer 15.
      formatPercent: (value) => percentFormatter.format(value / 100),
      formatThreshold: (base) => wholeFormatter.format(convert(base)),
      formatIn: (amount, code) =>
        new Intl.NumberFormat(locale, { style: 'currency', currency: code }).format(amount),
      live: rates?.live ?? false,
      rate,
    }
  }, [currency, locale, rate, rates?.live, setCurrency])

  return <MoneyContext.Provider value={value}>{children}</MoneyContext.Provider>
}

export function useMoney(): MoneyContextValue {
  const ctx = useContext(MoneyContext)
  if (!ctx) throw new Error('useMoney must be used within <MoneyProvider>')
  return ctx
}
