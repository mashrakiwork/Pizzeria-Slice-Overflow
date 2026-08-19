import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import BottomTabs from './BottomTabs'
import ErrorBoundary from './ErrorBoundary'
import Footer from './Footer'
import Navbar from './Navbar'

export default function Layout() {
  const { pathname } = useLocation()

  // A client-side route change keeps the old scroll position, which lands you
  // halfway down a page you have never seen. Reset it on navigation.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
  }, [pathname])

  return (
    <div className="flex min-h-screen flex-col">
      {/* The page's textured surface, behind everything. */}
      <div className="page-surface" aria-hidden="true" />
      {/* The header floats over the hero, so main starts at the very top and
       * pages that want a solid background paint their own. */}
      <Navbar />
      <main className="-mt-[var(--header-h)] flex-1 pt-[var(--header-h)]">
        {/* Around the page, not around the Layout: an error on one screen
          * should leave the header, footer and navigation usable so the
          * visitor can go somewhere else instead of reloading. */}
        <ErrorBoundary>
          <Outlet />
        </ErrorBoundary>
      </main>
      <Footer />
      {/* Clears the fixed mobile tab bar so the footer is never underneath it. */}
      <div className="h-[var(--tabbar-h)] md:hidden" aria-hidden="true" />
      <BottomTabs />
    </div>
  )
}
