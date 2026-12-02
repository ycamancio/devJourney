/** The shipped language (English): no dashes as pauses, "trash" and never "bin", figures in the backup line. */

import en from './en.json'
import { whatsNewTexts } from '../test/whatsNewTexts'

const whatsNewEn = await whatsNewTexts('en')

function flat(tree: Record<string, unknown>, prefix = ''): Map<string, string> {
  const out = new Map<string, string>()
  for (const [key, value] of Object.entries(tree)) {
    if (value && typeof value === 'object') for (const [k, v] of flat(value as Record<string, unknown>, `${prefix}${key}.`)) out.set(k, v)
    else out.set(prefix + key, String(value))
  }
  return out
}

const english = flat(en)

describe('the shipped language', () => {
  it('never pauses with a dash', () => {
    const dashed = [...english].filter(([, text]) => /[–—]/.test(text))
    expect(dashed.map(([key]) => key)).toEqual([])
  })

  it('says trash, never bin', () => {
    expect([...english].filter(([, text]) => /\bbins?\b/i.test(text)).map(([key, text]) => `${key}: ${text}`)).toEqual([])
    // Floor: the English texts are read at all.
    expect(english.size).toBeGreaterThan(300)
  })

  it('counts with figures throughout the backup line, never a figure next to a word', () => {
    for (const key of ['server.countAccounts_one', 'server.countFiles_one']) expect(english.get(key), key).toContain('{{count}}')
  })
})

/** Every text in a tree of entries, however deep, arrays included. */
function strings(tree: unknown): string[] {
  if (typeof tree === 'string') return [tree]
  if (tree && typeof tree === 'object') return Object.values(tree).flatMap(strings)
  return []
}

describe('what is new', () => {
  it('says trash', () => {
    const english = strings(whatsNewEn)
    expect(english.filter((text) => /\bbins?\b/i.test(text))).toEqual([])
    expect(english.length).toBeGreaterThan(8)
  })
})
