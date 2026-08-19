import { useTranslation } from 'react-i18next'
import { NavLink } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { useCart } from '../lib/cart'
import { CartIcon, HomeIcon, MenuBookIcon, TagIcon, UserIcon } from './Icons'

// The mobile primary navigation: a fixed tab bar in thumb reach, which is what
// a phone user actually expects from an ordering app. Hidden from md up, where
// the header's inline links take over.

interface Tab {
  to: string
  label: string
  Icon: (p: { size?: number }) => React.ReactElement
  /** Match this route exactly (so "/" is not active on every page). */
  end?: boolean
  /** Overlay the cart count. */
  badge?: boolean
}

// Keys, not text: this bar renders on every mobile screen, so a literal here
// is the single most visible untranslated string in the app.
const TABS: Tab[] = [
  { to: '/', label: 'nav.home', Icon: HomeIcon, end: true },
  { to: '/menu', label: 'nav.menu', Icon: MenuBookIcon },
  { to: '/deals', label: 'nav.deals', Icon: TagIcon },
  { to: '/cart', label: 'nav.cart', Icon: CartIcon, badge: true },
]

export default function BottomTabs() {
  const { count } = useCart()
  const { t } = useTranslation()
  const { user } = useAuth()

  const accountTab: Tab = user
    ? { to: '/orders', label: 'nav.orders', Icon: UserIcon }
    : { to: '/login', label: 'nav.signIn', Icon: UserIcon }

  return (
    <nav
      aria-label={t('a11y.primaryNav')}
      // Same reasoning as the header: the tab order stays Home, Menu, Deals,
      // Cart, Account in both languages, so the cart never swaps corners.
      dir="ltr"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-ink/90 backdrop-blur-xl md:hidden"
      // Keeps the bar clear of the iOS home indicator.
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      {/* `flex-1` alone does NOT make these fit: a flex item's default
        * min-width is auto, so it refuses to shrink below its own content and
        * five tabs held themselves at 96px each, 482px inside a 390px phone,
        * which is what let the whole page scroll sideways. `min-w-0` is what
        * actually permits the shrink. */}
      <ul className="mx-auto flex max-w-lg items-stretch">
        {[...TABS, accountTab].map(({ to, label, Icon, end, badge }) => (
          <li key={to} className="min-w-0 flex-1">
            <NavLink
              to={to}
              end={end}
              className={({ isActive }) =>
                `relative flex flex-col items-center gap-1 px-0.5 py-2.5 text-[0.7rem] font-semibold transition-colors ${
                  isActive ? 'text-flame' : 'text-muted'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {/* Active pill behind the icon, the same shape the desktop
                   * nav uses for its active link. */}
                  <span
                    className={`grid h-9 w-11 max-w-full place-items-center rounded-full transition-colors ${
                      isActive ? 'bg-flame/15' : ''
                    }`}
                  >
                    <Icon size={21} />
                    {badge && count > 0 && (
                      <span className="tabular absolute end-1/2 top-1 flex h-4 min-w-4 translate-x-3 items-center justify-center rounded-full bg-flame px-1 text-[0.6rem] font-bold text-charcoal">
                        {count}
                      </span>
                    )}
                  </span>
                  <span className="w-full truncate text-center">{t(label)}</span>
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
