/**
 * Where a text sends somebody, it names the place as the navigation of the settings names it today (plan
 * "Einstellungen", E39): "My account › Notifications", "Server › General › Web Push", API keys. None of the places of
 * before ("Settings → Sign-in", "My account, Security", "My account → Reminders", API tokens) is left.
 */
import english from './en.json'
import { whatsNewTexts } from '../test/whatsNewTexts'

const newsEn = await whatsNewTexts('en')

type Tree = { [key: string]: string | Tree }

function leaves(tree: Tree, prefix = ''): [string, string][] {
  return Object.entries(tree).flatMap(([name, value]) => {
    const key = prefix ? `${prefix}.${name}` : name
    return typeof value === 'string' ? [[key, value] as [string, string]] : leaves(value, key)
  })
}

const BEFORE: RegExp[] = [/Settings\s*(→|,|›)/, /My account\s*(→|,)/, /\bServer,\s*(General|Sign-in|Mail|Backups|Storage|Accounts|Log)/, /API tokens?\b/, /account settings/, /→\s*Reminders/, /›\s*Backups\b/]

// E46: a place is written group › area › card, never "…, card …" nor with an arrow between two places.
const FORM: RegExp[] = [/,\s*card\s+\S/, /(account|Server|General|Security)\s*→/, /→\s*(Security|Sign-in|Connections)/]

// Texts about another program, not about the app's settings (Immich names its own place).
const ELSEWHERE = new Set(['settings.immich.keyHint'])

describe('the places a text names (E39)', () => {
  it('names no place of before', () => {
    const found = leaves(english as Tree)
      .filter(([key]) => !ELSEWHERE.has(key) && !key.startsWith('whatsnew.'))
      .filter(([, text]) => [...BEFORE, ...FORM].some((pattern) => pattern.test(text)))
    expect(found).toEqual([])
  })

  it('starts a place with its group: the limit of an account is under Server › Accounts › Manage (E46, E48)', () => {
    expect(english.server.limitsHint).toBe('You set the limit of an account under Server › Accounts › Manage.')
  })

  it('names the places of today', () => {
    expect(english.server.push.renewText).toContain('My account › Notifications')
    expect(english.errors.token_invalid).toBe('No valid API key.')
    expect(english.errors.public_url_missing).toContain('Server › Sign-in')
  })
})

// E49: "What's new" points every entry, older ones too, at today's place ("where"); its text stays as it was written.
type News = Record<string, { sections: { where: string }[] }>

describe('the places of "What\'s new" (E49)', () => {
  const wheres = Object.entries(newsEn as News).flatMap(([version, entry]) => entry.sections.map((section) => [version, section.where] as const))
  it('names no place of before', () => {
    expect(wheres.filter(([, where]) => /Settings|My account,|My account › (Look|Reminders)|the form of a provider|Server,/.test(where))).toEqual([])
  })
  it('writes each place of the settings group › area', () => {
    expect(wheres.filter(([, where]) => /(My account|Server)(?! ›)/.test(where))).toEqual([])
    expect(wheres.some(([, where]) => where.includes('›'))).toBe(true)
  })

  it('leads to the area of today', () => {
    const where = (news: News, version: string) => news[version]!.sections.map((section) => section.where)
    expect(where(newsEn as News, '0.11.2')).toContain('Server › AI provider; Writing and Review')
  })
})
