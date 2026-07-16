import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'

type Mode = 'signin' | 'register' | 'guest'

const inputClass =
  'w-full rounded-lg border border-line bg-surface px-4 py-2.5 text-cream outline-none placeholder:text-muted focus:border-orange'

export default function Login() {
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
    { key: 'signin', label: 'Sign in' },
    { key: 'register', label: 'Register' },
    { key: 'guest', label: 'Guest' },
  ]

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <h1 className="text-center font-display text-3xl font-bold">Welcome back</h1>
      <p className="mt-1 text-center text-muted">Sign in to place your order.</p>

      <div className="mt-8 rounded-2xl border border-line bg-surface p-6">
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
                mode === t.key ? 'bg-orange text-charcoal' : 'text-muted hover:text-cream'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {error && (
          <div className="mb-4 rounded-lg bg-tomato/10 px-4 py-2 text-sm text-tomato">{error}</div>
        )}

        {mode === 'signin' && (
          <form className="space-y-3" onSubmit={(e) => (e.preventDefault(), onSignin())}>
            <input className={inputClass} type="email" placeholder="Email" value={email}
              onChange={(e) => setEmail(e.target.value)} required />
            <input className={inputClass} type="password" placeholder="Password" value={password}
              onChange={(e) => setPassword(e.target.value)} required />
            <button type="submit" disabled={busy}
              className="btn-primary w-full rounded-full py-3 font-semibold disabled:opacity-60">
              {busy ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
        )}

        {mode === 'register' && (
          <form className="space-y-3" onSubmit={(e) => (e.preventDefault(), onRegister())}>
            <input className={inputClass} placeholder="Full name" value={fullName}
              onChange={(e) => setFullName(e.target.value)} />
            <input className={inputClass} type="email" placeholder="Email" value={email}
              onChange={(e) => setEmail(e.target.value)} required />
            <input className={inputClass} type="password" placeholder="Password (min 8 chars)"
              value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
            <button type="submit" disabled={busy}
              className="btn-primary w-full rounded-full py-3 font-semibold disabled:opacity-60">
              {busy ? 'Creating…' : 'Create account'}
            </button>
          </form>
        )}

        {mode === 'guest' && (
          <div className="space-y-3">
            <p className="text-sm text-muted">
              No account needed — we'll text you a one-time code.
            </p>
            <input className={inputClass} type="tel" placeholder="Phone number" value={phone}
              onChange={(e) => setPhone(e.target.value)} disabled={otpSent} />
            {!otpSent ? (
              <button type="button" onClick={onRequestOtp} disabled={busy || phone.length < 6}
                className="btn-primary w-full rounded-full py-3 font-semibold disabled:opacity-60">
                {busy ? 'Sending…' : 'Send code'}
              </button>
            ) : (
              <>
                {devCode && (
                  <p className="rounded-lg bg-basil/10 px-4 py-2 text-sm text-basil">
                    Dev mode — your code is <b>{devCode}</b>
                  </p>
                )}
                <input className={inputClass} inputMode="numeric" placeholder="6-digit code"
                  value={code} onChange={(e) => setCode(e.target.value)} maxLength={6} />
                <button type="button" onClick={onVerifyOtp} disabled={busy || code.length !== 6}
                  className="btn-primary w-full rounded-full py-3 font-semibold disabled:opacity-60">
                  {busy ? 'Verifying…' : 'Verify & continue'}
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
