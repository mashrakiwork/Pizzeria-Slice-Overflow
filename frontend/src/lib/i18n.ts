import type { CSSProperties } from 'react'
import i18n from 'i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
import { initReactI18next, useTranslation } from 'react-i18next'
import en from '../locales/en'

/**
 * Translation setup.
 *
 * i18next rather than a hand-rolled lookup, for one reason that actually
 * matters here: Hebrew has more plural forms than English, and `Intl.PluralRules`
 * is what decides between them. A homemade `count === 1 ? a : b` is correct in
 * English and wrong in Hebrew, and that bug is invisible to anyone who only
 * reads the English.
 *
 * The catalogues are TypeScript modules, not JSON, so a key that exists in
 * `en` and not in `he` is a type error at build time rather than a raw
 * `deals.title` rendered to a customer.
 */

export const LANGUAGES = {
  en: { label: 'English', dir: 'ltr', locale: 'en-US' },
  he: { label: 'עברית', dir: 'rtl', locale: 'he-IL' },
} as const

export type Language = keyof typeof LANGUAGES

/** Which way the page runs. One of the two values `<html dir>` ever takes. */
export type Direction = (typeof LANGUAGES)[Language]['dir']

export const LANGUAGE_CODES = Object.keys(LANGUAGES) as Language[]

export function isLanguage(value: string | null | undefined): value is Language {
  return !!value && value in LANGUAGES
}

/** The stored language, or the closest supported match for the browser's. */
export function normalizeLanguage(value: string | undefined): Language {
  const base = value?.split('-')[0]
  return isLanguage(base) ? base : 'en'
}

export const STORAGE_KEY = 'sliceoverflow-language'

/**
 * Catalogue loaders, one dynamic import each.
 *
 * Only English is bundled, because it is the fallback and therefore has to be
 * resident before anything renders. Every other language is a separate chunk
 * fetched the first time it is actually selected, so an English visitor never
 * downloads Hebrew strings they will never read.
 */
const CATALOGUES: Record<Language, () => Promise<{ default: object }>> = {
  en: () => Promise.resolve({ default: en }),
  he: () => import('../locales/he'),
}

/**
 * The language to start in, read straight from the stored preference.
 *
 * Deliberately not `i18n.resolvedLanguage`. "Resolved" means the language that
 * can actually be served, and with the Hebrew bundle not yet fetched that is
 * the English fallback. Asking i18next which language to load the bundle for,
 * when it answers based on which bundles are loaded, is circular: the Hebrew
 * chunk would never be requested and a Hebrew visitor would get English.
 */
export function initialLanguage(): Language {
  const stored = localStorage.getItem(STORAGE_KEY)
  if (isLanguage(stored)) return stored
  return normalizeLanguage(navigator.language)
}

/** Make sure a language's strings are loaded. Idempotent and safe to await. */
export async function ensureCatalogue(lang: Language): Promise<void> {
  if (i18n.hasResourceBundle(lang, 'translation')) return
  const { default: catalogue } = await CATALOGUES[lang]()
  i18n.addResourceBundle(lang, 'translation', catalogue, true, true)
}

/**
 * Switch language, fetching its catalogue first.
 *
 * Loading before switching is what stops the UI flashing through untranslated
 * keys: i18next would otherwise change language immediately, render against an
 * empty bundle, and fill in when the chunk lands.
 */
export async function changeLanguage(lang: Language): Promise<void> {
  await ensureCatalogue(lang)
  await i18n.changeLanguage(lang)
}

/**
 * Resolves once i18next has finished detecting the language and initialising.
 *
 * Exported and awaited rather than fire-and-forget: `init` is asynchronous, so
 * `resolvedLanguage` is not trustworthy until this settles. Reading it too
 * early silently yields the fallback, which meant a visitor whose stored
 * language was Hebrew got an English page.
 */
export const i18nReady = i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: { en: { translation: en } },
    // Hebrew arrives via ensureCatalogue before first paint, see main.tsx.
    partialBundledLanguages: true,
    fallbackLng: 'en',
    supportedLngs: LANGUAGE_CODES,
    // Without this, "he-IL" from the browser would miss the "he" catalogue.
    load: 'languageOnly',
    detection: {
      order: ['localStorage', 'navigator'],
      lookupLocalStorage: STORAGE_KEY,
      caches: ['localStorage'],
    },
    interpolation: {
      // React escapes for us. Letting i18next escape as well double-encodes
      // anything with an ampersand in it, e.g. "Ham &amp; Tomato".
      escapeValue: false,
    },
    returnNull: false,
  })

/**
 * Reflect the active language on the document.
 *
 * `dir` on <html> is what makes the whole layout mirror, because every logical
 * CSS property in the stylesheet resolves against it. Setting it here, in one
 * place, is why no component has to know which way the page runs.
 */
export function applyDocumentLanguage(lang: Language): void {
  const { dir, locale } = LANGUAGES[lang]
  document.documentElement.lang = locale
  document.documentElement.dir = dir
}

/**
 * The BCP 47 locale for the active language, for Intl formatters.
 *
 * Not the same string as the i18next language: the catalogue is keyed "he",
 * but a date or a currency has to be formatted for "he-IL" to come out with
 * the right calendar, digits and symbol placement.
 */
export function useLocale(): string {
  const { i18n: instance } = useTranslation()
  return LANGUAGES[normalizeLanguage(instance.resolvedLanguage ?? instance.language)].locale
}

/* ------------------------------------------------------------------ *
 * Writing direction.
 *
 * The rule for this codebase, in one line: **layout is expressed in
 * logical properties, and JavaScript never asks which side is which.**
 *
 * CSS gets there on its own. `ps-4`, `me-2`, `start-0`, `text-start`,
 * `border-s` and friends all resolve against the `dir` attribute
 * `applyDocumentLanguage` stamps on <html>, so a component written in
 * logical properties mirrors for Hebrew with no code path of its own.
 * Physical `pl-4` / `left-0` / `text-left` are the bug, not the fix; the
 * only place they are legitimate is inside a subtree that is deliberately
 * pinned with `dir="ltr"` (the header and the mobile tab bar, so the cart
 * never changes corners on you).
 *
 * Three things CSS cannot do for us, which is what the helpers below are:
 *
 *  1. A value computed in JS and written to an inline style. `left: 40%`
 *     is physical however the page is running. Use `alongTrack`.
 *  2. A glyph that points somewhere - a chevron, an arrow, the delivery
 *     scooter. Mirrored with `MIRROR_IN_RTL`, which the icons in
 *     components/Icons.tsx already carry, so call sites get it for free.
 *  3. A gradient, which takes a physical angle. Use `to-r` plus
 *     `rtl:bg-gradient-to-l` so the fill runs the way the reader does.
 * ------------------------------------------------------------------ */

/**
 * The active writing direction, plus the two forms of it that get used.
 *
 * `rtl` for a branch, `sign` for arithmetic: multiplying a physical offset
 * by `sign` turns "12px toward the end" into the right number in either
 * direction without an `if` at every call site.
 */
export function useDirection(): { dir: Direction; rtl: boolean; sign: 1 | -1 } {
  const { i18n: instance } = useTranslation()
  const dir = LANGUAGES[normalizeLanguage(instance.resolvedLanguage ?? instance.language)].dir
  const rtl = dir === 'rtl'
  return { dir, rtl, sign: rtl ? -1 : 1 }
}

/**
 * Place an element a percentage of the way along a horizontal track.
 *
 * For anything whose position is a number the component works out - the
 * rider on the delivery tracker, the stops it rides between - where a
 * Tailwind class cannot reach. `inset-inline-start` is the logical twin of
 * `left`, so 0% is the side the reader starts from and 100% the side they
 * finish on, and the centring translate flips sign to match: under RTL the
 * offset is measured from the right edge, so pulling the element back by
 * half its width means pushing it *forward* on screen.
 *
 * Getting this wrong is not subtle. The scooter used to ride left-to-right
 * over a progress bar that filled right-to-left, so on a Hebrew page it
 * drove away from the destination it was supposed to be approaching.
 */
export function alongTrack(percent: number, rtl: boolean, y = '0'): CSSProperties {
  return {
    insetInlineStart: `${percent}%`,
    transform: `translate(${rtl ? '50%' : '-50%'}, ${y})`,
  }
}

/**
 * Mirror a directional glyph under RTL.
 *
 * Only for icons that *point*: a chevron, an arrow, the scooter. A logo, a
 * clock or a shopping cart is an object rather than a direction and must
 * not be flipped - a mirrored brand mark just looks broken.
 */
export const MIRROR_IN_RTL = 'rtl:-scale-x-100'

i18n.on('languageChanged', (lng) => applyDocumentLanguage(normalizeLanguage(lng)))
void i18nReady.then(() =>
  applyDocumentLanguage(normalizeLanguage(i18n.resolvedLanguage ?? i18n.language)),
)

export default i18n
