import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import SocialSignIn from '../components/SocialSignIn'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'

type Mode = 'signin' | 'register' | 'guest'

const inputClass =
  'w-full rounded-xl bg-raise px-4 py-3 text-cream outline-none ring-1 ring-line transition-colors placeholder:text-muted focus:ring-2 focus:ring-flame'

export default function Login() {
  // Aliased to `tr`: the mode tabs already bind `t` as their map variable, and
  // shadowing the translator inside that loop is a silent breakage.
  const { t: tr } = useTranslation()
  const [mode, setMode] = useState<Mode>('signin')
  const { login, register, verifyOtp } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const next = params.get('next') || '/'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [otpSent, setOtpSent] = useState(false)
  const [devCode, setDevCode] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function run(fn: () => Promise<void>) {
    setBusy(true)
    setError(null)
    try {
      await fn()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const onSignin = () => run(async () => {
    await login(email, password)
    navigate(next)
  })

  const onRegister = () => run(async () => {
    await register(email, password, fullName)
    navigate(next)
  })

  const onRequestOtp = () => run(async () => {
    const res = await api.requestOtp(phone)
    setOtpSent(true)
    setDevCode(res.dev_code ?? null)
  })

  const onVerifyOtp = () => run(async () => {
    await verifyOtp(phone, code)
    navigate(next)
  })

  const tabs: { key: Mode; label: string }[] = [
    { key: 'signin', label: tr('auth.signIn') },
    { key: 'register', label: tr('auth.register') },
    { key: 'guest', label: tr('nav.guest') },
  ]

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <h1 className="text-center font-display text-3xl font-bold">{tr('auth.welcome')}</h1>
      <p className="mt-1 text-center text-muted">{tr('auth.welcomeHint')}</p>

      <div className="card mt-8 p-6">
        <div className="mb-6 grid grid-cols-3 gap-1 rounded-full bg-raise p-1">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => {
                setMode(t.key)
                setError(null)
              }}
              className={`rounded-full py-2 text-sm font-semibold transition-colors ${
                mode === t.key
                  ? 'bg-gradient-to-br from-flame to-ember text-white shadow-glow'
                  : 'text-muted hover:text-cream'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {error && (
          <div className="mb-4 rounded-xl bg-ember/10 px-4 py-2.5 text-sm text-ember ring-1 ring-ember/25">
            {error}
          </div>
        )}

        {mode === 'signin' && (
          <form className="space-y-3" onSubmit={(e) => (e.preventDefault(), onSignin())}>
            <input className={inputClass} type="email" placeholder={tr('auth.email')} value={email}
              onChange={(e) => setEmail(e.target.value)} required />
            <input className={inputClass} type="password" placeholder={tr('auth.password')} value={password}
              onChange={(e) => setPassword(e.target.value)} required />
            <button type="submit" disabled={busy}
              className="btn btn-primary w-full py-3">
              {busy ? tr('auth.signingIn') : tr('auth.signIn')}
            </button>
          </form>
        )}

        {mode === 'register' && (
          <form className="space-y-3" onSubmit={(e) => (e.preventDefault(), onRegister())}>
            <input className={inputClass} placeholder={tr('checkout.name')} value={fullName}
              onChange={(e) => setFullName(e.target.value)} />
            <input className={inputClass} type="email" placeholder={tr('auth.email')} value={email}
              onChange={(e) => setEmail(e.target.value)} required />
            <input className={inputClass} type="password" placeholder={tr('auth.passwordHint')}
              value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
            <button type="submit" disabled={busy}
              className="btn btn-primary w-full py-3">
              {busy ? tr('auth.creating') : tr('auth.signUp')}
            </button>
          </form>
        )}

        {/* Social sign-in sits under the password forms, not the guest tab:
          * it is an alternative to typing a password, and the guest flow is an
          * alternative to having an account at all. */}
        {mode !== 'guest' && <SocialSignIn onDone={() => navigate(next)} />}

        {mode === 'guest' && (
          <div className="space-y-3">
            <p className="text-sm text-muted">{tr('auth.guestHint')}</p>
            <input className={inputClass} type="tel" placeholder={tr('auth.phone')} value={phone}
              onChange={(e) => setPhone(e.target.value)} disabled={otpSent} />
            {!otpSent ? (
              <button type="button" onClick={onRequestOtp} disabled={busy || phone.length < 6}
                className="btn btn-primary w-full py-3">
                {busy ? tr('auth.sending') : tr('auth.sendCode')}
              </button>
            ) : (
              <>
                {devCode && (
                  <p className="rounded-lg bg-basil/10 px-4 py-2 text-sm text-basil">
                    {tr('auth.devCode')} <b>{devCode}</b>
                  </p>
                )}
                <input className={inputClass} inputMode="numeric" placeholder={tr('auth.code')}
                  value={code} onChange={(e) => setCode(e.target.value)} maxLength={6} />
                <button type="button" onClick={onVerifyOtp} disabled={busy || code.length !== 6}
                  className="btn btn-primary w-full py-3">
                  {busy ? tr('auth.verifying') : tr('auth.verify')}
                </button>
              </>
            )}
          </div>
        )}
      </div>

      <p className="mt-4 text-center text-sm text-muted">
        <Link to="/menu" className="hover:text-cream">← Back to the menu</Link>
      </p>
    </div>
  )
}
