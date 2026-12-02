/**
 * "API usage": the totals of this month and of all time, and the latest calls one by one with their cost; a call
 * OpenRouter named no cost for shows a dash, a call that read nothing says so.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'

import type { ReadingUsage } from '../api/client'
import '../i18n'
import { changeLanguage } from '../i18n'
import { usd } from '../lib/money'
import { until } from '../test/wait'
import { ReadingsPage } from './ReadingsPage'

vi.mock('../state/auth', () => ({ useAuth: () => ({ me: { name: 'jule', profile: { timezone: 'Europe/Berlin' } } }) }))

let usage: ReadingUsage
let root: Root
let box: HTMLDivElement

beforeEach(async () => {
  await changeLanguage('de', false)
  usage = {
    all: { calls: 3, cost: 0.0034, tokens: 4200 },
    month: { calls: 2, cost: 0.0022, tokens: 2700 },
    recent: [
      { at: '2026-12-01T21:30:00+00:00', model: 'google/gemini-3.8-flash', ok: true, prompt_tokens: 1000, completion_tokens: 200, cost: 0.001, seconds: 18.2 },
      { at: '2026-12-01T21:00:00+00:00', model: 'google/gemini-3.8-flash', ok: false, prompt_tokens: 1200, completion_tokens: 300, cost: null, seconds: 22.1 },
    ],
  }
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(usage), { status: 200, headers: { 'Content-Type': 'application/json' } })))
})

afterEach(() => {
  act(() => root?.unmount())
  box?.remove()
  vi.unstubAllGlobals()
})

async function show(): Promise<void> {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  box = document.createElement('div')
  document.body.appendChild(box)
  root = createRoot(box)
  await act(async () =>
    root.render(
      <MemoryRouter>
        <ReadingsPage />
      </MemoryRouter>,
    ),
  )
  await until(() => box.querySelector('[data-reading-totals]') || box.querySelector('[role=alert]'), 'the usage')
}

it('shows what this month and all readings cost, and how many calls they were', async () => {
  await show()
  const [month, all] = [...box.querySelectorAll('[data-reading-totals] section')]
  expect(month.textContent).toContain('This month')
  expect(month.querySelector('[data-cost]')?.textContent).toBe(usd(0.0022, 'en'))
  expect(month.querySelector('[data-calls]')?.textContent).toContain('2 calls')
  expect(all.querySelector('[data-cost]')?.textContent).toBe(usd(0.0034, 'en'))
  expect(all.querySelector('[data-calls]')?.textContent).toContain('3 calls')
})

it('lists each call with its result, tokens, time and cost, a dash where no cost was named', async () => {
  await show()
  const rows = [...box.querySelectorAll('[data-reading-calls] tbody tr')].map((row) => [...row.querySelectorAll('td')].slice(1).map((cell) => cell.textContent))
  expect(rows).toEqual([
    ['Read', '1,200', '18.2', usd(0.001, 'en')],
    ['Not read', '1,500', '22.1', '–'],
  ])
  expect(box.textContent).toContain('google/gemini-3.8-flash')
})

it('says when nothing was read yet and leads to the settings', async () => {
  usage = { all: { calls: 0, cost: 0, tokens: 0 }, month: { calls: 0, cost: 0, tokens: 0 }, recent: [] }
  await show()
  expect(box.textContent).toContain('No photo read yet.')
  expect(box.querySelector('a[href="/settings/hermes"]')).not.toBeNull()
})

it('writes small sums with their digits', () => {
  expect(usd(0.0012, 'en')).toBe('$0.0012')
  expect(usd(0.25, 'en')).toBe('$0.250')
  expect(usd(3.5, 'en')).toBe('$3.50')
})
