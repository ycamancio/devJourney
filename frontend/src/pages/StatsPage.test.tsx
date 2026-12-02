/**
 * The statistics: what the server worked out is drawn as it comes (nothing is recomputed here), the value is named as
 * the person named it, every panel has its empty state, titles stay text, and the charts answer a tap.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'

import type { Stats } from '../api/client'
import '../i18n'
import { changeLanguage } from '../i18n'
import { StatsPage } from './StatsPage'
import { idle } from '../test/wait'

const MOOD = { id: 'v1', name: 'Laune', low: 'mies', high: 'super' }
const SLEEP = { id: 'v2', name: 'Schlaf', low: 'kaum', high: 'erholt' }
const COVER = 'illu:baum.abend.herbst'

function line(last: (number | null)[]): (number | null)[] {
  return [...Array<null>(180 - last.length).fill(null), ...last]
}

function stats(change: Partial<Stats> = {}): Stats {
  return {
    today: '2026-10-06',
    pages: 6,
    unreadable: 0,
    value: MOOD,
    values: [MOOD, SLEEP],
    tiles: { current: 2, longest: 12, longest_end: '2026-07-20', today_done: false, year: 2026, days_year: 140, days_total: 171, words: 12345, words_per_day: 72 },
    calendar: {
      start: '2026-04-13',
      weeks: 26,
      days: [
        { date: '2026-10-06', written: true, value: 9, title: 'Heute <img src=x onerror="window.__xss=1">' },
        { date: '2026-10-05', written: true, value: 4, title: 'Zu viel auf einmal' },
        { date: '2026-10-04', written: false, value: 2, title: 'Only ein Wert' },
        { date: '2026-04-13', written: true, value: null, title: '' },
      ],
    },
    series: {
      days: 180,
      end: '2026-10-06',
      values: {
        v1: { values: line([null, 6, 8]), means: line([null, 6, 7]), mean: { '30': 7, '90': 7, '180': 7.25 } },
        v2: { values: line([5, null]), means: line([5, 5]), mean: { '30': 5, '90': 5, '180': null } },
      },
    },
    weekdays: { days: [4, 6, 8, 5, 5, 7, 6].map((mean) => ({ n: 3, mean })), best: 2 },
    together: [
      { kind: 'value', name: 'Schlaf', a_n: 20, b_n: 12, a_mean: 7.5, b_mean: 5.25, diff: 2.25, similar: false },
      { kind: 'weekend', a_n: 9, b_n: 30, a_mean: 6.1, b_mean: 6.2, diff: -0.1, similar: true },
      { kind: 'tag', tag: 'sport', a_n: 6, b_n: 40, a_mean: 5, b_mean: 6.4, diff: -1.4, similar: false },
    ],
    tags: [{ tag: 'familie', count: 40 }, { tag: 'sport', count: 10 }],
    extremes: {
      '30': { count: 2, best: { date: '2026-10-05', title: 'Der Gute', excerpt: 'Ein guter day', cover: COVER, value: 9 }, worst: { date: '2026-10-04', title: 'Der Schlimme', excerpt: 'Ein schlimmer day', cover: COVER, value: 2 } },
      '365': { count: 1, best: null, worst: null },
      all: { count: 5, best: { date: '2026-03-01', title: 'Spring', excerpt: '', cover: COVER, value: 10 }, worst: { date: '2026-02-01', title: '', excerpt: 'Untitled', cover: COVER, value: 1 } },
    },
    writing: { total: 8, ai: 3, self: 5, photos: 2, shared: 1 },
    year_ago: { date: '2025-10-06', title: 'Der erste Schultag', excerpt: 'Mia war aufgeregt', cover: COVER },
    ...change,
  }
}

type Reply = { status: number; body: unknown }
let reply: Reply
let asked = 0

function serve(): void {
  asked = 0
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url === '/api/stats') {
        asked += 1
        return new Response(JSON.stringify(reply.body), { status: reply.status, headers: { 'Content-Type': 'application/json' } })
      }
      return new Response('[]', { status: 200, headers: { 'Content-Type': 'application/json' } })
    }),
  )
}

let root: Root
let box: HTMLDivElement


async function show(): Promise<void> {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  box = document.createElement('div')
  document.body.appendChild(box)
  root = createRoot(box)
  await act(async () =>
    root.render(
      <MemoryRouter>
        <StatsPage />
      </MemoryRouter>,
    ),
  )
  await idle()
}

async function click(element: Element | null | undefined): Promise<void> {
  if (!element) throw new Error('nothing to click')
  await act(async () => {
    element.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  })
  await idle()
}

/** The tooltip of a chart: drawn into the body, outside every card. */
const tip = () => document.querySelector<HTMLElement>('[data-chart-tip]')
const panel = (title: string) => [...box.querySelectorAll('section')].find((section) => section.querySelector('h2')?.textContent === title)

beforeEach(async () => {
  await changeLanguage('de', false)
  reply = { status: 200, body: stats() }
  serve()
})

afterEach(() => {
  act(() => root.unmount())
  box.remove()
  vi.unstubAllGlobals()
  delete (window as { __xss?: number }).__xss
})

describe('the streak with a goal and shields', () => {
  const tiles = () => [...box.querySelectorAll('.card')].slice(0, 2).map((tile) => tile.textContent?.trim())
  const rescues = () => [...box.querySelectorAll('[data-testid="rescues"] li')].map((item) => item.textContent)

  it('counts weeks below goal 7, says where the week stands and names the shields', async () => {
    reply.body = stats({
      tiles: { ...stats().tiles, unit: 'weeks', goal: 3, current: 6, longest: 9, shields: 2, week: { count: 2, goal: 3 }, rescues: [] },
    })
    await show()
    expect(tiles()).toEqual(['Streak6 weeks2 of 3 this week 2 shields', 'Longest streak9 weeksin July'])
    expect(box.querySelector('[title="Protects your streak in a week you miss"]')).not.toBeNull()
    expect(box.querySelector('[data-testid="rescues"]')).toBeNull()
  })

  it('names one shield in the singular and has no shield line for none', async () => {
    reply.body = stats({ tiles: { ...stats().tiles, unit: 'days', goal: 7, shields: 1, week: { count: 1, goal: 7 }, rescues: [] } })
    await show()
    expect(tiles()[0]).toBe('Streak2 daystoday is still open 1 shield')
    expect(box.querySelector('[title="Protects your streak on a missed day"]')).not.toBeNull()
    act(() => root.unmount())
    box.remove()
    reply.body = stats({ tiles: { ...stats().tiles, shields: 0 } })
    await show()
    expect(tiles()[0]).toBe('Streak2 daystoday is still open')
  })

  it('tells of the last days the streak was saved, newest first, at most three', async () => {
    reply.body = stats({ tiles: { ...stats().tiles, unit: 'days', goal: 7, shields: 0, rescues: ['2026-10-03', '2026-09-28', '2026-09-20', '2026-09-01', '2025-12-30'] } })
    await show()
    expect(rescues()).toEqual(['Streak saved on Saturday, October 3', 'Streak saved on Monday, September 28', 'Streak saved on Sunday, September 20'])
  })

  it('tells of saved weeks by the Monday they began and shows an older year with the year', async () => {
    reply.body = stats({ tiles: { ...stats().tiles, unit: 'weeks', goal: 2, week: { count: 0, goal: 2 }, rescues: ['2026-09-28', '2025-12-29'] } })
    await show()
    expect(rescues()).toEqual(['Streak saved in the week of Monday, September 28', 'Streak saved in the week of Monday, December 29, 2025'])
  })

  it('speaks English in English', async () => {
    await changeLanguage('en', false)
    reply.body = stats({ tiles: { ...stats().tiles, unit: 'weeks', goal: 3, current: 1, longest: 1, shields: 3, week: { count: 3, goal: 3 }, rescues: ['2026-09-28'] } })
    await show()
    expect(tiles()[0]).toBe('Streak1 week3 of 3 this week 3 shields')
    expect(rescues()).toEqual(['Streak saved in the week of Monday, September 28'])
  })
})

describe('the figures at the top', () => {
  it('draws the four tiles from the server, in German', async () => {
    await show()
    const tiles = [...box.querySelectorAll('.card')].slice(0, 4).map((tile) => tile.textContent?.trim())
    expect(tiles[0]).toBe('Streak2 daystoday is still open')
    expect(tiles[1]).toBe('Longest streak12 daysin July')
    expect(tiles[2]).toBe('Days 2026140171 in total')
    expect(tiles[3]).toBe('Words12,345about 72 a day')
    expect(box.querySelector('h1')!.textContent).toBe('Statistics')
    expect(box.textContent).toContain('Made only from your own days. Nobody else sees this page.')
  })

  it('says one day and still going, and a longest streak from another year with the year', async () => {
    reply.body = stats({ tiles: { ...stats().tiles, current: 1, longest: 1, today_done: true } })
    await show()
    let tiles = [...box.querySelectorAll('.card')].slice(0, 2).map((tile) => tile.textContent?.trim())
    expect(tiles).toEqual(['Streak1 dayalready written today', 'Longest streak1 daystill going'])
    act(() => root.unmount())
    box.remove()
    reply.body = stats({ tiles: { ...stats().tiles, longest_end: '2025-07-20' } })
    await show()
    tiles = [...box.querySelectorAll('.card')].slice(1, 2).map((tile) => tile.textContent?.trim())
    expect(tiles).toEqual(['Longest streak12 daysin July 2025'])
  })

  it('in English: the same figures, the English words', async () => {
    await changeLanguage('en', false)
    await show()
    expect(box.querySelector('h1')!.textContent).toBe('Statistics')
    const tiles = [...box.querySelectorAll('.card')].slice(0, 4).map((tile) => tile.textContent?.trim())
    expect(tiles).toEqual(['Streak2 daystoday is still open', 'Longest streak12 daysin July', 'Days 2026140171 in total', 'Words12,345about 72 a day'])
    // The panels about ratings are gone from the devotional journal.
    expect(panel('Your weekdays')).toBeUndefined()
  })
})


describe('the year as a calendar', () => {
  it('draws a square for each day up to today and tells a day on a tap, its title as text', async () => {
    await show()
    const squares = [...panel('Your half year')!.querySelectorAll('rect')]
    // 26 weeks from Monday 13 April, Tuesday 6 October is the second day of the last week: 25 * 7 + 2.
    expect(squares).toHaveLength(25 * 7 + 2)
    const today = squares.find((square) => square.getAttribute('data-date') === '2026-10-06')!
    expect(today.getAttribute('stroke')).toBe('var(--ink)')
    await click(today)
    expect(tip()!.textContent).toContain('Tuesday, October 6')
    // No rating in the tip: the devotional journal has none.
    expect(tip()!.textContent).not.toContain('Laune 9')
    expect(box.querySelectorAll('img[src="x"]')).toHaveLength(0)
    expect((window as { __xss?: number }).__xss).toBeUndefined()
    // A day without a page says so.
    await click(squares.find((square) => square.getAttribute('data-date') === '2026-10-03'))
    expect(tip()!.textContent).toContain('nothing written')
    // A second tap on the same square takes the tip away.
    await click(squares.find((square) => square.getAttribute('data-date') === '2026-10-03'))
    expect(tip()).toBeNull()
  })

})







describe('tags, writing and a year ago', () => {
  it('draws the tags with their bars, the split with percentages of the written days, and a year ago', async () => {
    await show()
    expect([...panel('Most used tags')!.querySelectorAll('li')].map((row) => row.textContent)).toEqual(['#familie40', '#sport10'])
    const split = [...panel('Writing')!.querySelectorAll('li')].map((row) => row.textContent)
    expect(split).toEqual(['Written out with the AI3' + '38 %', 'Written myself5' + '63 %', 'With photos2' + '25 %', 'Shared with the family1' + '13 %'])
    const ago = box.querySelector('a[href="/tag/2025-10-06"]')!
    expect(ago.textContent).toBe('One year ago todayDer erste SchultagMia war aufgeregt')
  })

  it('shows no year-ago card when there is no such day, and nothing divides by nothing', async () => {
    reply.body = stats({ year_ago: null, tags: [], writing: { total: 0, ai: 0, self: 0, photos: 0, shared: 0 } })
    await show()
    expect(box.querySelector('a[href="/tag/2025-10-06"]')).toBeNull()
    expect(panel('Most used tags')!.textContent).toContain('No tags yet.')
    expect([...panel('Writing')!.querySelectorAll('li')].map((row) => row.textContent)).toEqual(['Written out with the AI00 %', 'Written myself00 %', 'With photos00 %', 'Shared with the family00 %'])
    expect(box.textContent).not.toContain('NaN')
  })
})

describe('the page around', () => {
  it('asks the server once and shows an empty diary kindly, with the four tiles at zero', async () => {
    reply.body = stats({ pages: 0, tiles: { current: 0, longest: 0, longest_end: null, today_done: false, year: 2026, days_year: 0, days_total: 0, words: 0, words_per_day: 0 }, year_ago: null })
    await show()
    expect(asked).toBe(1)
    expect(box.textContent).toContain('No page written yet. Once you have written up your first day, your streak, your half year and more show up here.')
    expect(box.querySelectorAll('section')).toHaveLength(0)
    expect([...box.querySelectorAll('.card')].slice(0, 2).map((tile) => tile.textContent?.trim())).toEqual(['Streak0 daystoday is still open', 'Longest streak0 days'])
    expect(box.textContent).not.toContain('NaN')
  })

  it('says how many days could not be read', async () => {
    reply.body = stats({ unreadable: 2 })
    await show()
    expect(box.textContent).toContain('2 days could not be read and are missing here.')
  })

  it('says what went wrong in words when the server refuses', async () => {
    reply = { status: 429, body: { detail: { code: 'stats_too_often', message: 'x' } } }
    await show()
    expect(box.textContent).toContain('Too many looks at the statistics. Wait a minute.')
    expect(box.querySelectorAll('section')).toHaveLength(0)
  })
})
