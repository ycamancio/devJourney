/**
 * Settings, Attachments: the real values of the server, "Speicher für neue accounts" (plan E44) with its own saving,
 * the switch for converting, the queue in words, saving only what is in range, and the server without ffmpeg.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import type { AttachmentSettings } from '../../api/client'
import '../../i18n'
import { changeLanguage } from '../../i18n'
import { idle } from '../../test/wait'
import { AttachmentsCard } from './AttachmentsCard'

let settings: AttachmentSettings
let newAccounts = 5
let calls: { method: string; url: string; body: unknown }[] = []
let root: Root
let box: HTMLDivElement

function serve(): void {
  calls = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET'
      const body = init?.body ? JSON.parse(String(init.body)) : undefined
      calls.push({ method, url, body })
      const json = (data: unknown) => new Response(JSON.stringify(data), { status: 200, headers: { 'Content-Type': 'application/json' } })
      if (url === '/api/admin/attachments' && method === 'PUT') {
        settings = { ...settings, ...body }
        return json(settings)
      }
      if (url === '/api/admin/attachments') return json(settings)
      if (url === '/api/settings' && method === 'PUT') {
        newAccounts = body.new_account_storage_gb
        return json({ storage_per_person_gb: 5, new_account_storage_gb: newAccounts })
      }
      if (url === '/api/settings') return json({ storage_per_person_gb: 5, new_account_storage_gb: newAccounts })
      return json({})
    }),
  )
}

async function show(): Promise<void> {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  box = document.createElement('div')
  document.body.appendChild(box)
  root = createRoot(box)
  await act(async () => root.render(<AttachmentsCard />))
  await idle()
}

const fields = () => [...box.querySelectorAll<HTMLInputElement>('input[type="number"]:not([data-testid="new-account-storage"])')]
async function type(field: HTMLInputElement, value: string): Promise<void> {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(field, value)
    field.dispatchEvent(new Event('input', { bubbles: true }))
  })
}
/** The form of the attachment limits (the one with the number fields; "Speicher für neue accounts" has its own). */
async function save(form: Element = fields()[0]!.closest('form')!): Promise<void> {
  await act(async () => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))
  await idle()
}

beforeEach(async () => {
  await changeLanguage('de', false)
  newAccounts = 5
  settings = { video_max_mb: 500, other_max_mb: 100, convert: true, ffmpeg: true, queue: { waiting: 0, running: null, last: { seconds_video: 84, seconds_took: 230 } } }
  serve()
})

afterEach(() => {
  act(() => root.unmount())
  box.remove()
  vi.unstubAllGlobals()
})

it('shows the values of the server and the queue in words', async () => {
  await show()
  // The plan's first two cards of General: "Limits" and "Features for all accounts" (konten 1.1.0: the storage of
  // each account is set under "Accounts", the card says so).
  expect([...box.querySelectorAll('h2')].map((item) => item.textContent)).toEqual(['Limits', 'Features for all accounts'])
  expect([...box.querySelectorAll('[data-card]')].map((item) => item.getAttribute('data-card'))).toEqual(['limits', 'features'])
  expect(fields().map((field) => field.value)).toEqual(['500', '100'])
  expect(box.textContent).toContain('You set the limit of an account under Server › Accounts › Manage.')
  expect(box.querySelector<HTMLInputElement>('[data-testid="feature-convert"]')!.checked).toBe(true)
  expect(box.querySelector('[data-testid="queue"]')!.textContent).toContain('Queue:')
  expect(box.querySelector('[data-queue]')!.textContent).toBe('empty. Last converted: a video of 1:24 in 3 minutes 50.')
  expect(box.querySelector('[data-no-ffmpeg]')).toBeNull()
})

it('says how the queue stands while a video converts and others wait', async () => {
  settings.queue = { waiting: 2, running: { id: 'a'.repeat(32), progress: 37 }, last: null }
  await show()
  expect(box.querySelector('[data-queue]')!.textContent).toBe('one video is being converted (37 %). 2 videos waiting.')
})

it('saves the limits with their button, and the switch at once, each on its own', async () => {
  await show()
  await act(async () => box.querySelector<HTMLInputElement>('[data-testid="feature-convert"]')!.click())
  await idle()
  await type(fields()[0], '800')
  await save()
  expect(calls.filter((call) => call.method === 'PUT').map((call) => [call.url, call.body])).toEqual([
    ['/api/admin/attachments', { video_max_mb: 500, other_max_mb: 100, convert: false }],
    ['/api/admin/attachments', { video_max_mb: 800, other_max_mb: 100, convert: false }],
  ])
  // The storage per person is no field here any more: it is each account's, under "Accounts".
  expect(calls.some((call) => call.url === '/api/settings' && call.method === 'PUT')).toBe(false)
  expect(box.textContent).toContain('Saved.')
})

it('sends nothing out of range', async () => {
  await show()
  await type(fields()[0], '5000')
  await save()
  expect(calls.some((call) => call.method === 'PUT')).toBe(false)
  expect(box.querySelector('[role="alert"]')!.textContent).toContain('Video 1 to 4000 MB')
  await type(fields()[0], '500')
  await type(fields()[1], '0')
  await save()
  expect(calls.some((call) => call.method === 'PUT')).toBe(false)
})

it('says when the server has no ffmpeg, and offers no converting then', async () => {
  settings = { ...settings, ffmpeg: false, convert: false }
  await show()
  expect(box.querySelector('[data-no-ffmpeg]')!.textContent).toContain('This server has no ffmpeg. So videos and voice recordings do not work, PDFs and links do. The devJourney image brings ffmpeg along.')
  expect(box.querySelector<HTMLInputElement>('[data-testid="feature-convert"]')!.disabled).toBe(true)
})

it('has "Speicher für neue Konten" with its own saving: the value of the server, empty for no limit', async () => {
  await show()
  const storage = () => box.querySelector<HTMLInputElement>('[data-testid="new-account-storage"]')!
  const card = box.querySelector('[data-card="limits"]')!
  expect(card.contains(storage())).toBe(true)
  expect(card.textContent).toContain('Storage for new accounts (GB)')
  expect(card.textContent).toContain('Empty means no limit. Applies to accounts added from now on.')
  expect(storage().value).toBe('5')
  // Its button sits beside the field (Field action) and saves only this one.
  const button = box.querySelector<HTMLButtonElement>('[data-testid="new-account-storage-save"]')!
  expect(storage().closest('form')!.contains(button)).toBe(true)
  await type(storage(), '2.5')
  await save(storage().closest('form')!)
  expect(calls.filter((call) => call.method === 'PUT')).toEqual([{ method: 'PUT', url: '/api/settings', body: { new_account_storage_gb: 2.5 } }])
  expect(storage().value).toBe('2.5')
  await type(storage(), '')
  await save(storage().closest('form')!)
  expect(calls.at(-1)?.body).toEqual({ new_account_storage_gb: 0 })
  expect(storage().value).toBe('')
  const before = calls.length
  await type(storage(), '-3')
  await save(storage().closest('form')!)
  expect(calls.length).toBe(before)
  expect(card.textContent).toContain('Enter a number from 0 to 10000 or leave the field empty.')
})

it('gives each limit its own secondary "Speichern" beside the field, as nexnotes, and the features their sentence', async () => {
  await show()
  for (const id of ['video', 'other', 'new-account-storage']) {
    const button = box.querySelector<HTMLButtonElement>(`[data-testid="limits-${id}-save"], [data-testid="${id}-save"]`)!
    expect([button.dataset.kind, button.dataset.size, button.dataset.icon]).toEqual(['secondary', 'md', 'Check'])
    expect(button.closest('[data-part="field-action"]')).not.toBeNull()
  }
  expect(box.querySelector('[data-card="limits"] [data-kind="primary"]')).toBeNull()
  expect(box.querySelector('[data-card="features"]')!.textContent).toContain('What every account on this server may use.')
})

it('says so when "Speicher für neue Konten" cannot be loaded, instead of leaving the field out', async () => {
  const served = globalThis.fetch as unknown as (url: string, init?: RequestInit) => Promise<Response>
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) =>
      url === '/api/settings' ? new Response('{}', { status: 500, headers: { 'Content-Type': 'application/json' } }) : served(url, init),
    ),
  )
  await show()
  expect(box.querySelector('[data-testid="new-account-storage"]')).toBeNull()
  expect(fields()).toHaveLength(2)
  expect(box.querySelector('[aria-live="polite"]')?.textContent).toBe('Something went wrong on the server.')
})
