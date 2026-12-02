/**
 * Languages, as in nexlore. English ships with the app; the operator can add more as JSON files, which the
 * server offers under `/api/locales` (the shared module sprachen: `vendor/nexsprachen`, its list, texts and menus).
 *
 * English is always loaded and is the fallback: an added language may be incomplete, and whatever it leaves out
 * appears in English instead of as a raw key. An added file for `en` is laid over the shipped texts, so a
 * wording can be changed without a release.
 *
 * Texts are rendered as text by React. No translation is ever put into the page as HTML, because an added file
 * comes from outside the code.
 *
 * The texts of sign-in through providers (`oidc.…`) come with the shared module `vendor/nexoidc`, the same words in
 * every nex app; they are merged in here, `{{app}}` says "devJourney" and `{{slug}}` "nexdiary". So are those of accounts
 * (`account.…`, the shared module `vendor/nexkonten`) and of system mail (`mail.…`, `vendor/nexpost`). Those two
 * modules speak French as well: an added French file finds their texts already there.
 */

import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'

import { kontenVariables } from '../vendor/nexkonten/konten'
import kontenEn from '../vendor/nexkonten/konten.en.json'
import kontenFr from '../vendor/nexkonten/konten.fr.json'
import { postVariables } from '../vendor/nexpost/post'
import postEn from '../vendor/nexpost/post.en.json'
import postFr from '../vendor/nexpost/post.fr.json'
import { oidcVariables, oidcWording } from '../vendor/nexoidc/oidc'
import oidcEn from '../vendor/nexoidc/oidc.en.json'
import { ownLanguages, type BuiltIn, type LanguageOption } from '../vendor/nexsprachen/languages'
import type { Texts as FileTexts } from '../vendor/nexsprachen/sprachen'
import ownEn from './en.json'

type Texts = Record<string, unknown>

/** nexdiary's own texts with the shared texts of sign-in (nexdiary has invitations and more than one account),
 * accounts and system mail. */
const en: Texts = { ...ownEn, ...oidcWording(oidcEn, { singleAccount: false, invitations: true }), ...kontenEn, ...postEn }
/** French of the shared modules only: nexdiary itself ships no French, an operator's file brings the rest. */
const fr: Texts = { ...kontenFr, ...postFr }
/** What `{{app}}` stands for in the shared texts. */
export const APP_NAME = 'devJourney'
/** The name the app keeps under the hood: the slug of the sign-in providers and the prefix of its environment variables
 * (`NEXDIARY_SETUP_TOKEN` and so on), unchanged by the new display name so that existing setups keep working. */
const APP_SLUG = 'nexdiary'

export const SHIPPED: Record<string, { name: string; texts: Texts }> = {
  en: { name: 'English', texts: en },
}

export type { LanguageOption }

/** The languages nexdiary ships, each named in itself, as the server's `AppConfig.built_in`. */
export const BUILT_IN: BuiltIn = [
  { code: 'en', name: 'English' },
]

/** The operator's own languages (the shared module sprachen), asked for once per page load. */
export const own = ownLanguages({ base: '/api/locales' })

const FALLBACK = 'en'
const STORAGE_KEY = 'nexdiary.language'
const CODE = /^[a-z]{2,3}(?:-(?:[A-Z]{2}|[A-Z][a-z]{3}))?$/

/** Shipped texts first, the operator's file on top. False when there is nothing for this code at all. */
async function loadTexts(code: string): Promise<boolean> {
  const texts = await own.texts(code)
  if (texts) i18n.addResourceBundle(code, 'translation', texts, true, true)
  return code in SHIPPED || texts !== null
}

/** The choices of the language menu: English and every added one in its place among them, by name. */
export function languageOptions(): Promise<LanguageOption[]> {
  return own.options(BUILT_IN)
}

function storedLanguage(): string | null {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    return stored && CODE.test(stored) ? stored : null
  } catch {
    return null
  }
}

/** The first browser language nexdiary ships (only the language part counts: `en-GB` is `en`). */
export function browserLanguage(): string {
  for (const wanted of navigator.languages ?? [navigator.language]) {
    const primary = wanted.toLowerCase().split(/[-_]/)[0]
    if (primary in SHIPPED) return primary
  }
  return FALLBACK
}

// The shipped languages at once, so the first picture is never raw keys; an added one follows from the server.
const first = storedLanguage() ?? browserLanguage()
i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, fr: { translation: fr } },
  lng: first in SHIPPED ? first : FALLBACK,
  fallbackLng: FALLBACK,
  interpolation: { escapeValue: false, defaultVariables: { ...oidcVariables(APP_NAME, APP_SLUG), ...postVariables(APP_NAME), ...kontenVariables(APP_SLUG), app: APP_NAME } },
  returnNull: false,
})
document.documentElement.lang = i18n.language
if (!(first in SHIPPED)) void changeLanguage(first, false)
else void loadTexts(first).then(() => i18n.changeLanguage(first))

/** Switches the page to a language; false when nexdiary has none by that code. */
export async function changeLanguage(code: string, remember = true): Promise<boolean> {
  if (!(await loadTexts(code))) return false
  if (remember) {
    try {
      localStorage.setItem(STORAGE_KEY, code)
    } catch {
      // Then the choice only holds until the next reload.
    }
  }
  document.documentElement.lang = code
  await i18n.changeLanguage(code)
  return true
}

/** The English texts, for the template of the card "Sprachen" (the module adds `_meta`). */
export const ENGLISH = en as FileTexts

export default i18n
