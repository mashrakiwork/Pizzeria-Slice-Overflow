import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { api, TOKEN_KEY } from './api'
import type { User } from './types'

interface AuthContextValue {
  user: User | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  register: (email: string, password: string, fullName: string) => Promise<void>
  verifyOtp: (phone: string, code: string) => Promise<void>
  signInWithProvider: (provider: 'google' | 'apple', credential: string) => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

function storeToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token)
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  // On load, if we have a token, resolve the current user (clear it if invalid).
  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) {
      setLoading(false)
      return
    }
    api
      .me()
      .then(setUser)
      .catch(() => localStorage.removeItem(TOKEN_KEY))
      .finally(() => setLoading(false))
  }, [])

  async function login(email: string, password: string) {
    const { access_token } = await api.login(email, password)
    storeToken(access_token)
    setUser(await api.me())
  }

  async function register(email: string, password: string, fullName: string) {
    const { access_token } = await api.register(email, password, fullName)
    storeToken(access_token)
    setUser(await api.me())
  }

  /** Sign in with Google or Apple.
   *
   *  `credential` is the provider's ID token, which the server verifies. With
   *  no provider keys configured it is treated as a demo handle instead, so
   *  the flow is exercisable end to end without a Google Cloud project. */
  async function signInWithProvider(provider: 'google' | 'apple', credential: string) {
    const { access_token } = await api.oauth(provider, credential)
    storeToken(access_token)
    setUser(await api.me())
  }

  async function verifyOtp(phone: string, code: string) {
    const { access_token } = await api.verifyOtp(phone, code)
    storeToken(access_token)
    setUser(await api.me())
  }

  function logout() {
    localStorage.removeItem(TOKEN_KEY)
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, verifyOtp, signInWithProvider, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within <AuthProvider>')
  return ctx
}
