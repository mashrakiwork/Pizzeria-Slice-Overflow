import { useEffect, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import ErrorBoundary from './components/ErrorBoundary'
import Layout from './components/Layout'
import { setApiLanguage } from './lib/api'
import { AuthProvider } from './lib/auth'
import { CartProvider } from './lib/cart'
import { MoneyProvider } from './lib/money'
import About from './pages/About'
import Builder from './pages/Builder'
import Cart from './pages/Cart'
import Checkout from './pages/Checkout'
import Deals from './pages/Deals'
import Home from './pages/Home'
import Login from './pages/Login'
import Menu from './pages/Menu'
import NotFound from './pages/NotFound'
import Orders from './pages/Orders'
import OrderTracking from './pages/OrderTracking'
import Support from './pages/Support'

/**
 * Keeps the API client's Accept-Language in step with the UI language.
 *
 * Menu copy is translated server-side, so switching language has to change
 * what the next request asks for. Assigning during render as well as in the
 * effect matters: a child can fire its first fetch before effects run, and
 * that request would otherwise go out asking for the previous language.
 */
function ApiLanguageSync({ children }: { children: ReactNode }) {
  const { i18n } = useTranslation()
  const language = i18n.resolvedLanguage ?? i18n.language
  setApiLanguage(language)
  useEffect(() => setApiLanguage(language), [language])
  return <>{children}</>
}

export default function App() {
  return (
    // Two boundaries, at different depths and for different failures.
    //
    // The outer one wraps the providers. A throw inside CartProvider or
    // MoneyProvider happens above the router, so the inner boundary never sees
    // it and the whole document goes blank, which is exactly what a malformed
    // basket in localStorage used to do.
    //
    // A second boundary sits inside Layout, around the routed page only, so a
    // failure on one screen leaves the header, footer and navigation intact.
    <ErrorBoundary>
      <ApiLanguageSync>
        <MoneyProvider>
          <AuthProvider>
            <CartProvider>
              <BrowserRouter>
                <Routes>
                  <Route element={<Layout />}>
                    <Route path="/" element={<Home />} />
                    <Route path="/menu" element={<Menu />} />
                    <Route path="/builder" element={<Builder />} />
                    <Route path="/deals" element={<Deals />} />
                    <Route path="/cart" element={<Cart />} />
                    <Route path="/checkout" element={<Checkout />} />
                    <Route path="/login" element={<Login />} />
                    <Route path="/orders" element={<Orders />} />
                    <Route path="/orders/:number" element={<OrderTracking />} />
                    <Route path="/about" element={<About />} />
                    <Route path="/support" element={<Support />} />
                    <Route path="*" element={<NotFound />} />
                  </Route>
                </Routes>
              </BrowserRouter>
            </CartProvider>
          </AuthProvider>
        </MoneyProvider>
      </ApiLanguageSync>
    </ErrorBoundary>
  )
}
