import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useSearchParams } from 'react-router-dom'
import BackLink from '../components/BackLink'
import SocialSignIn from '../components/SocialSignIn'
import { ApiError, api } from '../lib/api'
import { useAuth } from '../lib/auth'

type Mode = 'signin' | 'register' | 'guest'
type FieldName = 'fullName' | 'email' | 'password' | 'phone' | 'code'

const inputClass =
  'w-full rounded-xl bg-raise px-4 py-3 text-cream outline-none ring-1 ring-line transition-colors placeholder:text-muted focus:ring-2 focus:ring-flame'
const invalidClass = 'ring-2 ring-ember focus:ring-ember'

/**
 * What the server's address validator will accept, approximated.
 *
 * Deliberately stricter than `<input type="email">`, which is happy with
 * "me@localhost" - no dot, no top-level domain - and then the request comes
 * back 422 from a validator that is not. Matching the browser's rule would
 * mean the only feedback for a plausible-looking typo arrived from the server,
 * in English, as a status number.
 */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/
const MIN_PASSWORD = 8
const MIN_PHONE = 6
const CODE_LENGTH = 6

/**
 * One input plus the message that belongs to it, wired together for a11y.
 *
 * Declared at module scope rather than inside `Login`. A component defined in
 * a render body is a new function on every render, which React treats as a
 * different component type: it unmounts the old input and mounts a fresh one,
 * and the caret jumps out of the box after every keystroke.
 */
function Field({
  name,
  message,
  inputRef,
  ...rest
}: {
  name: FieldName
  message?: string
  inputRef: React.RefObject<HTMLInputElement | null>
} & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <input
        {...rest}
        name={name}
        ref={inputRef}
        aria-invalid={message ? true : undefined}
        aria-describedby={message ? `${name}-error` : undefined}
        className={`${inputClass} ${message ? invalidClass : ''}`}
      />
      {message && (
        // role="alert", so the message is announced when it appears rather than
        // only being found by someone who goes looking for it.
        <p id={`${name}-error`} role="alert" className="mt-1.5 px-1 text-xs text-ember">
          {message}
        </p>
      )}
    </div>
  )
}

/**
 * Sign in, register, or take a one-time code as a guest.
 *
 * Validation is ours rather than the browser's, and the forms carry
 * `noValidate` to say so. Native constraint validation focuses the offending
 * field and shows a bubble beside it, which is exactly enough to be confusing:
 * the bubble is transient, it is in the browser's language rather than the
 * page's, and on a rejected registration all the customer actually saw was the
 * cursor jumping back to the address with nothing to say why. An inline
 * message under the field stays put, is translated with everything else, and
 * is announced by a screen reader through aria-describedby.
 */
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
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<FieldName, string>>>({})
  const [busy, setBusy] = useState(false)

  const fullNameRef = useRef<HTMLInputElement>(null)
  const emailRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)
  const phoneRef = useRef<HTMLInputElement>(null)
  const codeRef = useRef<HTMLInputElement>(null)
  const refs: Record<FieldName, React.RefObject<HTMLInputElement | null>> = {
    fullName: fullNameRef,
    email: emailRef,
    password: passwordRef,
    phone: phoneRef,
    code: codeRef,
  }

  /** The problem with one field, already translated, or null if it is fine. */
  function problem(field: FieldName): string | null {
    switch (field) {
      case 'email':
        if (!email.trim()) return tr('auth.errors.emailRequired')
        return EMAIL_PATTERN.test(email.trim()) ? null : tr('auth.errors.emailInvalid')
      case 'password':
        if (!password) return tr('auth.errors.passwordRequired')
        // Length is only enforced where an account is being created. Signing in
        // checks that the password is *right*, and telling someone the password
        // they already have is too short is both wrong and unhelpful.
        if (mode === 'register' && password.length < MIN_PASSWORD)
          return tr('auth.errors.passwordShort', { count: MIN_PASSWORD })
        return null
      case 'phone':
        return phone.trim().length >= MIN_PHONE ? null : tr('auth.errors.phoneInvalid')
      case 'code':
        return code.trim().length === CODE_LENGTH
          ? null
          : tr('auth.errors.codeLength', { count: CODE_LENGTH })
      case 'fullName':
        return null // optional; the server defaults it to an empty string
    }
  }

  /**
   * Validate a form, showing every problem at once and focusing the first.
   *
   * All of them, not just the first: a customer who fixes one field and is then
   * told about the next has been made to submit the form three times to learn
   * three things the page already knew before the first press.
   */
  function valid(fields: FieldName[]): boolean {
    const found: Partial<Record<FieldName, string>> = {}
    for (const field of fields) {
      const message = problem(field)
      if (message) found[field] = message
    }
    setFieldErrors(found)
    const first = fields.find((f) => found[f])
    if (first) {
      refs[first].current?.focus()
      return false
    }
    return true
  }

  /** A server failure, in the reader's language wherever we can recognise it. */
  function describe(e: unknown): string {
    if (e instanceof ApiError) {
      if (e.status === 409) return tr('auth.errors.emailTaken')
      if (e.status === 401) return tr('auth.errors.badCredentials')
      if (e.status === 422) return tr('auth.errors.checkDetails')
      if (e.status === 400) return tr('auth.errors.badCode')
      if (e.status >= 500) return tr('auth.errors.server')
    }
    return (e as Error).message
  }

  async function run(fields: FieldName[], fn: () => Promise<void>) {
    setError(null)
    if (!valid(fields)) return
    setBusy(true)
    try {
      await fn()
    } catch (e) {
      setError(describe(e))
    } finally {
      setBusy(false)
    }
  }

  /** Clear a field's complaint as soon as it is being addressed. */
  const edit =
    (name: FieldName, set: (value: string) => void) =>
    (e: React.ChangeEvent<HTMLInputElement>) => {
      set(e.target.value)
      if (fieldErrors[name]) setFieldErrors((prev) => ({ ...prev, [name]: undefined }))
    }

  const onSignin = () =>
    run(['email', 'password'], async () => {
      await login(email.trim(), password)
      navigate(next)
    })

  const onRegister = () =>
    run(['fullName', 'email', 'password'], async () => {
      await register(email.trim(), password, fullName.trim())
      navigate(next)
    })

  const onRequestOtp = () =>
    run(['phone'], async () => {
      const res = await api.requestOtp(phone.trim())
      setOtpSent(true)
      setDevCode(res.dev_code ?? null)
    })

  const onVerifyOtp = () =>
    run(['code'], async () => {
      await verifyOtp(phone.trim(), code.trim())
      navigate(next)
    })

  const tabs: { key: Mode; label: string }[] = [
    { key: 'signin', label: tr('auth.signIn') },
    { key: 'register', label: tr('auth.register') },
    { key: 'guest', label: tr('nav.guest') },
  ]

  /** `<Field>` with this screen's state already wired in. */
  const field = (name: FieldName) => ({
    name,
    inputRef: refs[name],
    message: fieldErrors[name],
  })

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
                setFieldErrors({})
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
          <div
            role="alert"
            className="mb-4 rounded-xl bg-ember/10 px-4 py-2.5 text-sm text-ember ring-1 ring-ember/25"
          >
            {error}
          </div>
        )}

        {mode === 'signin' && (
          <form
            className="space-y-3"
            noValidate
            onSubmit={(e) => (e.preventDefault(), onSignin())}
          >
            <Field
              {...field('email')}
              type="email"
              autoComplete="email"
              placeholder={tr('auth.email')}
              value={email}
              onChange={edit('email', setEmail)}
            />
            <Field
              {...field('password')}
              type="password"
              autoComplete="current-password"
              placeholder={tr('auth.password')}
              value={password}
              onChange={edit('password', setPassword)}
            />
            <button type="submit" disabled={busy} className="btn btn-primary w-full py-3">
              {busy ? tr('auth.signingIn') : tr('auth.signIn')}
            </button>
          </form>
        )}

        {mode === 'register' && (
          <form
            className="space-y-3"
            noValidate
            onSubmit={(e) => (e.preventDefault(), onRegister())}
          >
            <Field
              {...field('fullName')}
              autoComplete="name"
              placeholder={tr('checkout.name')}
              value={fullName}
              onChange={edit('fullName', setFullName)}
            />
            <Field
              {...field('email')}
              type="email"
              autoComplete="email"
              placeholder={tr('auth.email')}
              value={email}
              onChange={edit('email', setEmail)}
            />
            <Field
              {...field('password')}
              type="password"
              autoComplete="new-password"
              placeholder={tr('auth.passwordHint')}
              value={password}
              onChange={edit('password', setPassword)}
            />
            <button type="submit" disabled={busy} className="btn btn-primary w-full py-3">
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
            <Field
              {...field('phone')}
              type="tel"
              autoComplete="tel"
              placeholder={tr('auth.phone')}
              value={phone}
              onChange={edit('phone', setPhone)}
              disabled={otpSent}
            />
            {!otpSent ? (
              <button
                type="button"
                onClick={onRequestOtp}
                disabled={busy}
                className="btn btn-primary w-full py-3"
              >
                {busy ? tr('auth.sending') : tr('auth.sendCode')}
              </button>
            ) : (
              <>
                {devCode && (
                  <p className="rounded-lg bg-basil/10 px-4 py-2 text-sm text-basil">
                    {tr('auth.devCode')} <b>{devCode}</b>
                  </p>
                )}
                <Field
                  {...field('code')}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder={tr('auth.code')}
                  value={code}
                  onChange={edit('code', setCode)}
                  maxLength={CODE_LENGTH}
                />
                <button
                  type="button"
                  onClick={onVerifyOtp}
                  disabled={busy}
                  className="btn btn-primary w-full py-3"
                >
                  {busy ? tr('auth.verifying') : tr('auth.verify')}
                </button>
              </>
            )}
          </div>
        )}
      </div>

      <p className="mt-4 text-center text-sm text-muted">
        <BackLink to="/menu" label={tr('common.backToMenu')} />
      </p>
    </div>
  )
}
