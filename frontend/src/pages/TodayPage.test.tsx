/**
 * The home page: the greeting by the hour (the hour comes from outside, no test hangs on the clock), the day as the
 * server names it, only the card to write an entry, the search below it and the latest entries after it, in every
 * layout; the search by book or date, one line per day leading to it; the latest entries in the order the server gives
 * (the most recently created first), each leading to its day, and the way to the whole journal.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'

import type { Profile, SearchResult } from '../api/client'
import { linesOf } from '../components/DevotionalSearch'
import '../i18n'
import { changeLanguage } from '../i18n'
import { greetingOf, TodayPage } from './TodayPage'
import { eventually, idle } from '../test/wait'

const me: { name: string; display_name: string; profile: Profile } = {
  name: 'jule',
  display_name: 'Jule',
  profile: { palette: 'salbei', mode: 'system', layout: 'page', quick_start: true, journal: 'blog', timezone: 'Europe/Berlin', timezone_source: 'browser', ai: true },
}
vi.mock('../state/auth', () => ({ useAuth: () => ({ me }) }))

const TODAY = {
  date: '2026-10-06',
  notes: [{ id: 'a0000000-0000-4000-8000-000000000001', date: '2026-10-06', text: 'schlecht geschlafen', prompt: null, photo_id: null, created_at: '2026-10-06T05:12:00+00:00', updated_at: null }],
  day: null,
  values: [],
  streak: 4,
  question: { id: 'q1', text: 'Was hat dich heute gefreut?' },
}

const DAY = { title: 'Gnade', excerpt: 'Denn also hat Gott die Welt geliebt', tags: [], cover: '', written_by: null, first_value: null, shared_with: [], unreadable: false }

const FOUND: SearchResult = {
  results: [
    { date: '2026-10-04', kind: 'reference', snippet: 'John 3:16' },
    { date: '2026-10-04', kind: 'text', snippet: '… also hat Gott …' },
    { date: '2026-09-01', kind: 'note', snippet: '… John the Baptist …' },
  ],
  more: false,
  days: { '2026-10-04': { date: '2026-10-04', ...DAY } },
}

let searches: string[] = []
let latest: Record<string, unknown>[] = []
let asked: string[] = []

function serve(): void {
  searches = []
  asked = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } })
      if (url.startsWith('/api/today')) return json(TODAY)
      if (url.startsWith('/api/journal/latest')) {
        asked.push(url)
        return json({ days: latest })
      }
      if (url === '/api/search') {
        const q = JSON.parse(String(init?.body)).q as string
        searches.push(q)
        return json(q === 'nothing' ? { results: [], more: false, days: {} } : FOUND)
      }
      return json([])
    }),
  )
}

let root: Root
let box: HTMLDivElement

async function show(layout: Profile['layout']): Promise<void> {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  me.profile = { ...me.profile, layout }
  box = document.createElement('div')
  document.body.appendChild(box)
  root = createRoot(box)
  await act(async () =>
    root.render(
      <MemoryRouter>
        <TodayPage now={new Date(2026, 9, 6, 19, 30)} />
      </MemoryRouter>,
    ),
  )
  await idle()
}

function search(text: string): void {
  const field = box.querySelector<HTMLInputElement>('[data-devotional-search] input')!
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  act(() => {
    setter.call(field, text)
    field.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

beforeEach(async () => {
  await changeLanguage('de', false)
  serve()
})

afterEach(() => {
  act(() => root?.unmount())
  box?.remove()
  vi.unstubAllGlobals()
})

describe('the greeting', () => {
  it('is the morning until eleven, the day until six, then the evening', () => {
    expect([0, 10, 11, 17, 18, 23].map(greetingOf)).toEqual(['morning', 'morning', 'day', 'day', 'evening', 'evening'])
  })

  it('names the day the server calls today, and the person', async () => {
    await show('page')
    expect(box.querySelector('header p')!.textContent).toBe('Tuesday, October 6')
    expect(box.querySelector('h1')!.textContent).toBe('Good evening, Jule')
  })
})

describe('the home page', () => {
  it.each(['page', 'columns', 'chat'] as const)('holds the card to write an entry, the search and the latest entries, layout %s', async (layout) => {
    await show(layout)
    const name = (part: Element) => (part.hasAttribute('data-write-entry') ? ':write' : part.hasAttribute('data-devotional-search') ? ':search' : part.hasAttribute('data-latest-entries') ? ':latest' : '')
    const parts = [...box.querySelector('.page')!.children].map((part) => part.tagName.toLowerCase() + name(part))
    expect(parts).toEqual(['header', 'section:write', 'section:search', 'section:latest'])
    expect(box.textContent).not.toContain('schlecht geschlafen')
    expect(box.textContent).not.toContain('Was hat dich heute gefreut?')
    expect(box.querySelector('textarea')).toBeNull()
  })

  it('offers the three kinds of entry', async () => {
    await show('page')
    const buttons = [...box.querySelectorAll('[data-write-entry] button')].map((button) => button.textContent?.trim())
    expect(buttons).toEqual(['Bible reading', 'Prayer', 'Sermon'])
  })
})

describe('the search', () => {
  it('searches once typing rests and shows one line per day that leads to it', async () => {
    await show('page')
    search('John')
    await eventually(() => expect(box.querySelector('[data-search-results]')).not.toBeNull())
    expect(searches).toEqual(['John'])
    const links = [...box.querySelectorAll<HTMLAnchorElement>('[data-search-results] a')]
    // The day found through a note alone is not listed: notes are not part of the app any more.
    expect(links.map((link) => link.getAttribute('href'))).toEqual(['/tag/2026-10-04'])
    expect(links[0].textContent).toContain('Gnade')
    expect(links[0].textContent).toContain('John 3:16')
    expect(box.textContent).toContain('1 day')
  })

  it('says so when nothing is found, and empties with the cross', async () => {
    await show('page')
    search('nothing')
    await eventually(() => expect(box.textContent).toContain('Nothing found.'))
    act(() => box.querySelector<HTMLButtonElement>('[data-devotional-search] button[aria-label="Clear the search"]')!.click())
    expect(box.querySelector('[data-search-results]')).toBeNull()
    expect(box.querySelector<HTMLInputElement>('[data-devotional-search] input')!.value).toBe('')
  })
})

describe('the latest entries', () => {
  const entry = (date: string, title: string, created: string, extra: Record<string, unknown> = {}) => ({ ...DAY, date, title, excerpt: `Text of ${title}`, created_at: created, ...extra })

  beforeEach(() => {
    latest = []
  })

  it('asks for the last seven and lists them in the order the server gives, each leading to its day', async () => {
    latest = [
      entry('2026-10-06', 'Tuesday', '2026-10-06T07:00:00+00:00', { kind: 'bible', reference: 'John 3' }),
      entry('2026-09-01', 'Caught up on September', '2026-10-05T20:00:00+00:00'),
      entry('2026-10-05', 'Monday', '2026-10-05T07:00:00+00:00', { kind: 'prayer' }),
    ]
    await show('page')
    await eventually(() => expect(box.querySelectorAll('[data-latest-entry]')).toHaveLength(3))
    expect(asked).toEqual(['/api/journal/latest?limit=7'])
    const links = [...box.querySelectorAll<HTMLAnchorElement>('[data-latest-entry]')]
    expect(links.map((link) => link.getAttribute('href'))).toEqual(['/tag/2026-10-06', '/tag/2026-09-01', '/tag/2026-10-05'])
    expect(links[0].textContent).toContain('Tuesday, October 6')
    expect(links[0].textContent).toContain('Bible reading')
    expect(links[0].textContent).toContain('John 3')
    expect(links[0].textContent).toContain('Text of Tuesday')
    expect(links[1].textContent).toContain('Caught up on September')
    const all = box.querySelector<HTMLAnchorElement>('[data-latest-entries] a[href="/tagebuch"]')
    expect(all?.textContent).toContain('See all in the journal')
  })

  it('says where the entries will be while there are none', async () => {
    await show('page')
    await eventually(() => expect(box.querySelector('[data-latest-entries]')!.textContent).toContain('Your entries appear here once you have written one.'))
    expect(box.querySelector('[data-latest-entries] a')).toBeNull()
  })
})

describe('the lines of a search', () => {
  it('takes the title of a day found by its date, and leaves out a day with notes only and what only a note holds', () => {
    const lines = linesOf({
      results: [
        { date: '2026-10-04', kind: 'date', snippet: 'Gnade' },
        { date: '2026-10-04', kind: 'reference', snippet: 'Psalm 23', note_id: 'n1' },
        { date: '2026-10-03', kind: 'reference', snippet: 'Psalm 23', note_id: 'n2' },
      ],
      more: false,
      days: { '2026-10-04': { date: '2026-10-04', ...DAY } },
    })
    expect(lines.map(({ date, title, detail }) => ({ date, title, detail }))).toEqual([
      { date: '2026-10-04', title: 'Gnade', detail: 'Denn also hat Gott die Welt geliebt' },
    ])
  })
})
