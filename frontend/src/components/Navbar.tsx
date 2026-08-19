import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { useCart } from '../lib/cart'
import { BurgerIcon, CartIcon, CloseIcon, UserIcon } from './Icons'
import LocalePicker from './LocalePicker'
import Logo from './Logo'

// Desktop and mobile get genuinely different navigation rather than the same
// bar squeezed down. On a phone the primary destinations live in a thumb-reach
// tab bar at the bottom of the screen (see BottomTabs). This header keeps only
// the brand, the cart and a drawer for the secondary pages.

// Pixels of scroll over which the header fades from transparent to solid.
const SOLID_AFTER = 120

// Labels are translation keys, not text: the nav is the one place every page
// renders, so a hardcoded string here is visible on every screen of the site.
const ALL_LINKS = [
  { to: '/menu', key: 'nav.menu' },
  { to: '/deals', key: 'nav.deals' },
  { to: '/about', key: 'nav.about' },
  { to: '/support', key: 'nav.support' },
]

function AccountMenu() {
  const { t } = useTranslation()
  const { user, logout } = useAuth()
  const [open, setOpen] = useState(false)

  if (!user) {
    return (
      <Link to="/login" className="btn btn-secondary px-4 py-2 text-sm">
        {t('nav.signIn')}
      </Link>
    )
  }

  const label = user.is_guest
    ? t('nav.guest')
    : user.full_name || user.email?.split('@')[0] || t('nav.account')

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex items-center gap-2 rounded-full bg-raise px-2 py-1.5 text-sm font-medium text-cream ring-1 ring-line transition-colors hover:bg-line sm:px-3"
      >
        <span className="grid h-6 w-6 place-items-center rounded-full bg-gradient-to-br from-flame to-ember text-xs font-bold text-white">
          {label.charAt(0).toUpperCase()}
        </span>
        <span className="hidden max-w-24 truncate sm:inline">{label}</span>
      </button>
      {open && (
        <div
          role="menu"
          className="card absolute end-0 z-50 mt-2 w-48 overflow-hidden p-1"
          onMouseLeave={() => setOpen(false)}
        >
          <Link
            to="/orders"
            onClick={() => setOpen(false)}
            className="block rounded-lg px-3 py-2 text-sm text-cream hover:bg-raise"
          >
            {t('nav.orders')}
          </Link>
          <button
            type="button"
            onClick={() => {
              logout()
              setOpen(false)
            }}
            className="block w-full rounded-lg px-3 py-2 text-start text-sm text-ember hover:bg-raise"
          >
            {t('nav.signOut')}
          </button>
        </div>
      )}
    </div>
  )
}

export default function Navbar() {
  const { t } = useTranslation()
  const { count } = useCart()
  const [open, setOpen] = useState(false)
  const location = useLocation()
  const headerRef = useRef<HTMLElement>(null)

  // Close the drawer on navigation so it never lingers over the new page.
  useEffect(() => setOpen(false), [location.pathname])

  // The header is transparent over the top of the page and gains its own
  // surface as you scroll, so the hero is never boxed in.
  //
  // This used to be a boolean flipped at 24px, which meant the bar went from
  // fully transparent to 85% opaque in one frame: the background texture behind
  // it visibly changed strength between "scrolled to the top" and "one notch
  // down". It is a continuous ramp now, written straight to a custom property
  // so scrolling never re-renders React.
  useEffect(() => {
    const el = headerRef.current
    if (!el) return
    let raf = 0
    const update = () => {
      raf = 0
      el.style.setProperty('--solid', Math.min(1, window.scrollY / SOLID_AFTER).toFixed(3))
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      if (raf) cancelAnimationFrame(raf)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  // A drawer over the page must not leave the page scrolling behind it.
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [open])

  return (
    <>
      <header ref={headerRef} className="site-header sticky top-0 z-40">
        {/* A three-column grid, not justify-between.
          *
          * With justify-between the middle group is centred between its
          * neighbours, not on the page, so the wider side (the cart, account
          * and locale controls) shoved the links off-centre by half the
          * difference. Equal 1fr gutters make the centre column the page
          * centre no matter what the sides weigh. */}
        <nav
          // dir="ltr" pins the bar's physical layout: brand on the left, cart
          // and menu button on the right, in every language.
          //
          // Mirroring the whole interface is the usual rule for right-to-left,
          // and page *content* here still mirrors. Chrome is the exception on
          // purpose: the cart and the menu button are targets people reach for
          // from muscle memory, and moving them to the opposite corner because
          // the reader switched language costs more than the mirroring gains.
          // The labels inside still render right-to-left, since bidi resolves
          // direction per text run rather than per container.
          dir="ltr"
          // Columns are assigned explicitly rather than left to auto-placement.
          // The link row is display:none below md, and a display:none grid item
          // is not placed in the grid at all, so the actions flowed into the
          // middle column and the cart ended up beside the logo instead of at
          // the right edge.
          className="mx-auto grid max-w-shell grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 py-3"
        >
          <Link to="/" aria-label={t('nav.homeAria')} className="col-start-1 justify-self-start">
            <Logo />
          </Link>

          <div className="col-start-2 hidden items-center gap-1 md:flex">
            {ALL_LINKS.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                className={({ isActive }) =>
                  `rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                    isActive ? 'bg-flame/15 text-flame' : 'text-muted hover:text-cream'
                  }`
                }
              >
                {t(l.key)}
              </NavLink>
            ))}
          </div>

          <div className="col-start-3 flex items-center gap-2 justify-self-end">
            {/* Language and currency. Desktop only: on a phone they live in the
              * drawer, where there is room to show both without shrinking the
              * cart button into a target nobody can hit. */}
            <div className="hidden md:block">
              <LocalePicker />
            </div>
            <div className="hidden sm:block">
              <AccountMenu />
            </div>

            {/* The cart lives in the bottom tab bar on mobile, so this is a
             * desktop-only control rather than a duplicate of it. */}
            <Link
              to="/cart"
              aria-label={t('nav.cart', { count })}
              className="btn btn-primary relative hidden px-4 py-2 text-sm sm:inline-flex"
            >
              <CartIcon size={18} />
              <span className="hidden md:inline">{t('nav.cart')}</span>
              {count > 0 && (
                <span className="tabular absolute -end-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-cream px-1 text-xs font-bold text-charcoal">
                  {count}
                </span>
              )}
            </Link>

            <button
              type="button"
              aria-label={open ? t('nav.closeMenu') : t('nav.openMenu')}
              aria-expanded={open}
              onClick={() => setOpen((o) => !o)}
              className="grid h-10 w-10 place-items-center rounded-full bg-raise text-cream ring-1 ring-line transition-colors hover:bg-line md:hidden"
            >
              <BurgerIcon size={20} />
            </button>
          </div>
        </nav>
      </header>

      {/* Mobile drawer, a full sheet, not a squeezed dropdown. */}
      {open && (
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            type="button"
            aria-label={t('nav.closeMenu')}
            onClick={() => setOpen(false)}
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
          />
          <div className="animate-fade-up absolute inset-x-0 top-0 rounded-b-3xl bg-coal p-5 shadow-warm ring-1 ring-line">
            <div className="flex items-center justify-between">
              <Logo />
              <button
                type="button"
                aria-label={t('nav.closeMenu')}
                onClick={() => setOpen(false)}
                className="grid h-10 w-10 place-items-center rounded-full bg-raise text-cream ring-1 ring-line"
              >
                <CloseIcon size={20} />
              </button>
            </div>

            <div className="mt-5 flex flex-col gap-1">
              {ALL_LINKS.map((l) => (
                <NavLink
                  key={l.to}
                  to={l.to}
                  className={({ isActive }) =>
                    `rounded-xl px-4 py-3.5 text-base font-semibold transition-colors ${
                      isActive ? 'bg-flame/15 text-flame' : 'text-cream hover:bg-surface'
                    }`
                  }
                >
                  {t(l.key)}
                </NavLink>
              ))}
              <NavLink
                to="/orders"
                className={({ isActive }) =>
                  `rounded-xl px-4 py-3.5 text-base font-semibold transition-colors ${
                    isActive ? 'bg-flame/15 text-flame' : 'text-cream hover:bg-surface'
                  }`
                }
              >
                {t('nav.orders')}
              </NavLink>
            </div>

            <div className="mt-5 border-t border-line pt-4">
              <LocalePicker variant="inline" />
            </div>

            <div className="mt-5 border-t border-line pt-4">
              <MobileAccount />
            </div>
          </div>
        </div>
      )}
    </>
  )
}

function MobileAccount() {
  const { t } = useTranslation()
  const { user, logout } = useAuth()
  if (!user) {
    return (
      <Link to="/login" className="btn btn-primary w-full px-5 py-3">
        <UserIcon size={18} /> {t('nav.signIn')}
      </Link>
    )
  }
  const label = user.is_guest
    ? t('nav.guest')
    : user.full_name || user.email?.split('@')[0] || t('nav.account')
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="flex items-center gap-2 text-sm text-muted">
        <span className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-flame to-ember text-sm font-bold text-white">
          {label.charAt(0).toUpperCase()}
        </span>
        <span className="truncate">{label}</span>
      </span>
      <button type="button" onClick={logout} className="btn btn-secondary px-4 py-2 text-sm">
        {t('nav.signOut')}
      </button>
    </div>
  )
}
