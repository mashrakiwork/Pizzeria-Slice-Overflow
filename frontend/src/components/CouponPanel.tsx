import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { useMoney } from '../lib/money'
import type { Coupon, CouponCheck } from '../lib/types'
import Chip from './Chip'
import { CheckIcon, CloseIcon, TicketIcon } from './Icons'

/**
 * Coupon entry for the cart.
 *
 * The code is checked against the server rather than evaluated here, for the
 * same reason prices are: the client knowing what a coupon is worth is a
 * convenience, and the server deciding is the actual rule. Checkout revalidates
 * and recomputes regardless, so nothing here can talk the total down.
 *
 * The published demo codes are listed underneath, because a coupon field with
 * no codes to try is a dead end in a portfolio demo.
 */
export default function CouponPanel({
  subtotal,
  dealDiscount,
  applied,
  onApply,
}: {
  subtotal: number
  dealDiscount: number
  applied: CouponCheck | null
  onApply: (coupon: CouponCheck | null) => void
}) {
  const { t } = useTranslation()
  const { format, formatThreshold } = useMoney()
  const [code, setCode] = useState('')
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState<CouponCheck | null>(null)
  const [available, setAvailable] = useState<Coupon[]>([])

  useEffect(() => {
    api
      .coupons()
      .then(setAvailable)
      .catch(() => setAvailable([]))
  }, [])

  // A coupon's worth depends on the basket, so an applied one has to be
  // rechecked when the basket changes. Without this, adding an item leaves a
  // stale discount on screen that checkout would then disagree with.
  useEffect(() => {
    if (!applied) return
    let cancelled = false
    api
      .checkCoupon(applied.code, subtotal, dealDiscount)
      .then((result) => {
        if (cancelled) return
        onApply(result.valid ? result : null)
        if (!result.valid) setError(result)
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
    // Deliberately keyed on the numbers, not on `applied`: including the
    // object would re-run this with every result it sets.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subtotal, dealDiscount])

  const submit = async (raw: string) => {
    const trimmed = raw.trim()
    if (!trimmed || checking) return
    setChecking(true)
    setError(null)
    try {
      const result = await api.checkCoupon(trimmed, subtotal, dealDiscount)
      if (result.valid) {
        onApply(result)
        setCode('')
      } else {
        onApply(null)
        setError(result)
      }
    } catch {
      setError({
        valid: false,
        code: trimmed,
        description: '',
        discount: 0,
        reason: 'invalid',
        required_subtotal: null,
      })
    } finally {
      setChecking(false)
    }
  }

  const summarize = (c: Coupon) => {
    const value = c.kind === 'percent' ? `${c.value}%` : formatThreshold(c.value)
    if (c.min_subtotal === null) return <bdi>{value}</bdi>
    // Two isolated runs rather than one concatenated string: the amount is a
    // left-to-right token and the condition is Hebrew, and the separator
    // between them lands on the wrong side without isolation.
    return (
      <>
        <bdi>{value}</bdi>
        {' · '}
        <bdi>{t('deals.minSubtotal', { amount: formatThreshold(c.min_subtotal) })}</bdi>
      </>
    )
  }

  const message = (reason: string | null, required: number | null) => {
    if (reason === 'minimum' && required !== null) {
      return t('coupons.minimum', { amount: formatThreshold(required) })
    }
    if (reason === 'expired') return t('coupons.expired')
    if (reason === 'exhausted') return t('coupons.exhausted')
    return t('coupons.invalid')
  }

  return (
    <section className="mt-4 border-t border-line pt-4">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-cream">
        <TicketIcon size={16} className="text-flame" />
        {t('coupons.title')}
      </h3>

      {applied ? (
        <div className="mt-2 flex items-center justify-between gap-3 rounded-xl bg-basil/10 px-3 py-2.5 text-sm ring-1 ring-basil/25">
          <span className="flex min-w-0 items-center gap-2 text-basil">
            <CheckIcon size={15} />
            <span className="tabular truncate font-semibold">{applied.code}</span>
            <span className="truncate text-xs opacity-80">
              {t('coupons.savings', { amount: format(applied.discount) })}
            </span>
          </span>
          <button
            type="button"
            onClick={() => {
              onApply(null)
              setError(null)
            }}
            aria-label={t('coupons.remove')}
            className="shrink-0 rounded-full p-1 text-muted transition-colors hover:text-cream"
          >
            <CloseIcon size={16} />
          </button>
        </div>
      ) : (
        <form
          className="mt-2 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            void submit(code)
          }}
        >
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder={t('coupons.placeholder')}
            aria-label={t('coupons.title')}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            className="tabular min-w-0 flex-1 rounded-xl bg-raise px-3 py-2.5 text-sm uppercase text-cream ring-1 ring-line outline-none transition-shadow placeholder:normal-case placeholder:text-muted focus:ring-2 focus:ring-flame"
          />
          <button
            type="submit"
            disabled={checking || code.trim() === ''}
            className="btn btn-secondary shrink-0 px-4 py-2.5 text-sm disabled:opacity-50"
          >
            {t('coupons.apply')}
          </button>
        </form>
      )}

      {error && !applied && (
        <p className="mt-2 text-xs text-ember">
          {message(error.reason, error.required_subtotal)}
        </p>
      )}

      {!applied && available.length > 0 && (
        <div className="mt-3">
          <p className="text-xs text-muted">{t('coupons.tryThese')}</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {available.map((c) => (
              <button key={c.code} type="button" onClick={() => void submit(c.code)}>
                <Chip tone="flame" active={false} size="xs">
                  <span className="tabular font-bold">{c.code}</span>
                  <span className="opacity-75">{summarize(c)}</span>
                </Chip>
              </button>
            ))}
          </div>
        </div>
      )}

      <p className="mt-3 text-xs leading-relaxed text-muted">{t('coupons.notWithDeals')}</p>
    </section>
  )
}
