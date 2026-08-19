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

i18n.on('languageChanged', (lng) => applyDocumentLanguage(normalizeLanguage(lng)))
void i18nReady.then(() =>
  applyDocumentLanguage(normalizeLanguage(i18n.resolvedLanguage ?? i18n.language)),
)

export default i18n
