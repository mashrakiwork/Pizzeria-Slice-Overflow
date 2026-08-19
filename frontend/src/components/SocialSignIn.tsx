import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useLocale } from '../lib/i18n'
import { renderGoogleButton, signInWithApple, type ProviderConfig } from '../lib/socialAuth'
import { AppleIcon, GoogleIcon } from './Icons'

/**
 * Continue with Google or Apple.
 *
 * When a client id is configured this runs the providers' real SDKs: Google's
 * own rendered button, and Sign in with Apple in a popup. Both hand back an ID
 * token, which the backend verifies against the provider's published signing
 * keys before trusting any claim in it (see backend/app/services/oauth.py).
 *
 * When no client id is configured, which is how this runs with zero setup,
 * the buttons say plainly that they are a stand-in rather than imitating a
 * provider consent screen. Faking Google's UI would be worse than not having
 * it: it trains people to trust a login box that is not Google's, and it
 * breaches both companies' brand terms.
 */
export default function SocialSignIn({ onDone }: { onDone?: () => void }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { signInWithProvider } = useAuth()
  const [providers, setProviders] = useState<Record<string, ProviderConfig> | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const googleSlot = useRef<HTMLDivElement>(null)

  useEffect(() => {
    api
      .signInProviders()
      .then((r) => setProviders(r.providers as Record<string, ProviderConfig>))
      .catch(() => setProviders({}))
  }, [])

  const submit = useCallback(
    async (provider: 'google' | 'apple', credential: string) => {
      setBusy(provider)
      setError(null)
      try {
        await signInWithProvider(provider, credential)
        onDone?.()
      } catch {
        setError(t('auth.failed'))
      } finally {
        setBusy(null)
      }
    },
    [onDone, signInWithProvider, t],
  )

  const google = providers?.google
  const apple = providers?.apple

  // Google renders its own button into a slot we own. Re-run on locale change
  // so the button's wording follows the rest of the page.
  useEffect(() => {
    const slot = googleSlot.current
    if (!google?.configured || !slot) return
    let cancelled = false
    renderGoogleButton(slot, google.client_id, locale, (credential) => {
      if (!cancelled) void submit('google', credential)
    }).catch(() => {
      if (!cancelled) setError(t('auth.providerUnavailable', { provider: t('auth.google') }))
    })
    return () => {
      cancelled = true
    }
  }, [google?.configured, google?.client_id, locale, submit, t])

  const startApple = async () => {
    if (!apple?.configured || busy) return
    setBusy('apple')
    setError(null)
    try {
      const token = await signInWithApple(apple.client_id)
      await submit('apple', token)
    } catch {
      // Includes the visitor simply closing the popup, which is not an error
      // worth shouting about, so the message stays neutral.
      setError(t('auth.providerUnavailable', { provider: t('auth.apple') }))
    } finally {
      setBusy(null)
    }
  }

  // Nothing configured: offer the labelled stand-in so the flow is still
  // walkable end to end in a demo deployment.
  const isDemo = providers !== null && !google?.configured && !apple?.configured

  if (providers === null) return null

  return (
    <div>
      <div className="my-5 flex items-center gap-3" aria-hidden="true">
        <span className="h-px flex-1 bg-line" />
        <span className="text-xs uppercase tracking-wider text-muted">{t('auth.or')}</span>
        <span className="h-px flex-1 bg-line" />
      </div>

      {/* Stacked, not side by side. Two "Continue with ..." buttons in a row
        * cannot fit a narrow card, and because a flex item's min-width is auto
        * they refused to shrink and overflowed the card edge instead. */}
      <div className="flex flex-col gap-2">
        {google?.configured && (
          // Google's SDK writes its own button in here. min-w-0 so the slot can
          // be measured before the script has drawn anything into it.
          <div ref={googleSlot} className="flex min-w-0 justify-center [&>div]:!w-full" />
        )}

        {apple?.configured && (
          <button
            type="button"
            onClick={() => void startApple()}
            disabled={busy !== null}
            className="btn w-full min-w-0 gap-2.5 rounded-full bg-white px-5 py-3 font-semibold text-black transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            <AppleIcon size={18} />
            <span className="truncate">
              {t('auth.continueWith', { provider: t('auth.apple') })}
            </span>
          </button>
        )}

        {/* Demo buttons carry each provider's real styling, because the point
          * of the demo is to show what the finished flow looks like. The
          * caption underneath says plainly that no API call happens, which is
          * what keeps it a mock-up rather than a fake sign-in prompt. */}
        {isDemo && (
          <>
            <button
              type="button"
              onClick={() => void submit('google', 'demo')}
              disabled={busy !== null}
              className="btn w-full min-w-0 gap-2.5 rounded-full bg-white px-5 py-3 font-semibold text-[#1f1f1f] transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              <GoogleIcon size={18} />
              <span className="truncate">
                {t('auth.continueWith', { provider: t('auth.google') })}
              </span>
            </button>
            <button
              type="button"
              onClick={() => void submit('apple', 'demo')}
              disabled={busy !== null}
              className="btn w-full min-w-0 gap-2.5 rounded-full bg-black px-5 py-3 font-semibold text-white ring-1 ring-white/15 transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              <AppleIcon size={18} />
              <span className="truncate">
                {t('auth.continueWith', { provider: t('auth.apple') })}
              </span>
            </button>
          </>
        )}
      </div>

      {error && <p className="mt-2 text-sm text-ember">{error}</p>}

      {isDemo && (
        <p className="mt-3 text-xs leading-relaxed text-muted">{t('auth.demoProviderNote')}</p>
      )}
    </div>
  )
}
