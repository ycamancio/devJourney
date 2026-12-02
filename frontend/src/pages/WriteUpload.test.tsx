/**
 * "Upload photo" for a Bible reading or a sermon: the photo goes to OpenRouter as it is (never kept as a photo of the
 * day), and what was read fills the page: the passage, the title while there is none, and the text in place of an
 * empty page. A date written on the photo that is not the day being written opens that day's page with the reading.
 * Without an OpenRouter key the button says so and leads to the settings.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

import { WriteOfDay } from '../App'
import '../i18n'
import { changeLanguage } from '../i18n'
import { idle, until } from '../test/wait'

vi.mock('../state/auth', () => ({
  useAuth: () => ({ me: { name: 'jule', display_name: 'Jule', profile: { mode: 'light', layout: 'page', quick_start: false, journal: 'blog', timezone: 'Europe/Berlin', timezone_source: 'manual' } } }),
}))

const DATE = '2026-10-06'
type Call = { method: string; url: string; raw: unknown }
let calls: Call[] = []
const PAGE_PHOTO = 'e'.repeat(32)
/** The photos the server holds, by day. */
let dayPhotos: Record<string, Record<string, unknown>[]> = {}
let reading: Record<string, unknown> | { status: number; code: string } = { kind: 'bible', reference: 'Johannes 3,16', date: '', text: 'Denn also hat Gott die Welt geliebt\nGnade', cost: 0.0012, seconds: 18.2 }

function serve(): void {
  calls = []
  dayPhotos = {}
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET'
      calls.push({ method, url, raw: init?.body })
      const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } })
      if (url === '/api/hermes/read-upload') {
        if ('status' in reading) return json({ detail: { code: reading.code, message: 'x' } }, reading.status as number)
        return json(reading)
      }
      if (url.startsWith('/api/photos?') && method === 'POST') {
        const day = new URL(url, 'http://x').searchParams.get('date')
        const photo = { id: PAGE_PHOTO, date: day, source: 'upload', width: 10, height: 10, on_note: false, created_at: `${day}T08:00:00+00:00` }
        dayPhotos[day ?? ''] = [...(dayPhotos[day ?? ''] ?? []), photo]
        return json(photo, 201)
      }
      if (url.startsWith('/api/photos?')) return json(dayPhotos[new URL(url, 'http://x').searchParams.get('date') ?? ''] ?? [])
      if (/^\/api\/days\/[\d-]+\/draft$/.test(url)) return method === 'PUT' ? json({ ...JSON.parse(String(init!.body)), updated_at: '' }) : json(null)
      if (/^\/api\/days\/[\d-]+$/.test(url)) return json({ detail: { code: 'not_found', message: 'x' } }, 404)
      if (url === '/api/ai') return json({ provider: 'none', to: '', model: '', mine: true, available: false })
      if (url.startsWith('/api/prompts/pool')) return json({ questions: [] })
      if (url.startsWith('/api/elsewhere/day')) return json({ date: DATE, nextime: null, nextasks: null, nexfolk: false })
      return json([])
    }),
  )
}

let root: Root
let box: HTMLDivElement

async function show(state: unknown = { kind: 'bible' }): Promise<void> {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  box = document.createElement('div')
  document.body.appendChild(box)
  root = createRoot(box)
  await act(async () =>
    root.render(
      <MemoryRouter initialEntries={[{ pathname: `/tag/${DATE}/schreiben`, state }]}>
        <Routes>
          <Route path="/tag/:date/schreiben" element={<WriteOfDay />} />
          <Route path="*" element={<p>woanders</p>} />
        </Routes>
      </MemoryRouter>,
    ),
  )
  await until(() => box.querySelector('[contenteditable]'), 'the page opening')
  await idle()
}

const reference = () => box.querySelector<HTMLInputElement>('[data-entry-kind-row] input:not([type=file])')
const title = () => box.querySelector<HTMLTextAreaElement>('textarea[aria-label="Title"]')!
const editorText = () => box.querySelector('[contenteditable]')!.textContent ?? ''
const photoUploads = () => calls.filter((call) => call.method === 'POST' && call.url.startsWith('/api/photos?')).map((call) => new URL(call.url, 'http://x').searchParams.get('date'))
const drafts = () => calls.filter((call) => call.method === 'PUT' && call.url.endsWith('/draft')).map((call) => ({ url: call.url, body: JSON.parse(String(call.raw)) }))
const chip = (name: string) => [...box.querySelectorAll<HTMLButtonElement>('[role=radio]')].find((item) => item.textContent?.trim() === name)!

async function upload(): Promise<File> {
  const file = new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], 'seite.jpg', { type: 'image/jpeg' })
  const input = box.querySelector<HTMLInputElement>('[data-read-upload] input[type=file]')!
  Object.defineProperty(input, 'files', { value: [file], configurable: true })
  await act(async () => {
    input.dispatchEvent(new Event('change', { bubbles: true }))
  })
  await idle()
  return file
}

beforeEach(async () => {
  await changeLanguage('de', false)
  reading = { kind: 'bible', reference: 'Johannes 3,16', date: '', text: 'Denn also hat Gott die Welt geliebt\nGnade', cost: 0.0012, seconds: 18.2 }
  serve()
})

afterEach(() => {
  act(() => root?.unmount())
  box?.remove()
  vi.unstubAllGlobals()
})

it('is offered for a Bible reading and a sermon, not for a prayer or no kind', async () => {
  await show()
  expect(box.querySelector('[data-read-upload]')?.textContent).toContain('Upload photo')
  await act(async () => chip('Sermon').click())
  expect(box.querySelector('[data-read-upload]')).not.toBeNull()
  await act(async () => chip('Prayer').click())
  expect(box.querySelector('[data-read-upload]')).toBeNull()
  await act(async () => chip('Prayer').click())
  expect(box.querySelector('[data-read-upload]')).toBeNull()
})

it('sends the photo itself to be read and fills the passage, the title and the text', async () => {
  await show()
  const file = await upload()
  await until(() => reference()?.value === 'Johannes 3,16', 'the passage')
  const sent = calls.filter((call) => call.url === '/api/hermes/read-upload')
  expect(sent).toHaveLength(1)
  expect(sent[0].method).toBe('POST')
  expect(sent[0].raw).toBe(file)
  // The photo of the page is laid onto the day too, among its photos.
  await until(() => photoUploads().length === 1, 'the photo laid onto the day')
  expect(photoUploads()).toEqual([DATE])
  expect(calls.find((call) => call.method === 'POST' && call.url.startsWith('/api/photos?'))!.raw).toBe(file)
  expect(title().value).toBe('Johannes 3,16')
  await until(() => editorText().includes('Gnade'), 'the text')
  expect(editorText()).toContain('Denn also hat Gott die Welt geliebt')
  expect(box.querySelectorAll('[contenteditable] p').length).toBeGreaterThanOrEqual(2)
  // What the call took and cost, with the way to all readings.
  const cost = box.querySelector('[data-reading-cost]')!
  expect(cost.textContent).toContain('Read in 18.2 s')
  expect(cost.textContent).toContain(new Intl.NumberFormat('en', { style: 'currency', currency: 'USD', minimumFractionDigits: 4, maximumFractionDigits: 4 }).format(0.0012))
  expect(cost.querySelector('a')?.getAttribute('href')).toBe('/leituras')
})

it('keeps a title already written', async () => {
  await show()
  const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!
  act(() => {
    setter.call(title(), 'Morgens')
    title().dispatchEvent(new Event('input', { bubbles: true }))
  })
  await upload()
  await until(() => reference()?.value === 'Johannes 3,16', 'the passage')
  expect(title().value).toBe('Morgens')
})

it('opens the page of the date written on the photo, filled with what was read', async () => {
  reading = { kind: 'sermon', reference: 'Pastorin Ana, Hoffnung', date: '2026-10-04', text: 'Hoffnung lässt nicht zuschanden werden' }
  await show({ kind: 'sermon' })
  await upload()
  await until(() => calls.some((call) => call.url === '/api/days/2026-10-04'), 'the other day loading')
  await until(() => reference()?.value === 'Pastorin Ana, Hoffnung', 'the passage on that day')
  expect(title().value).toBe('Pastorin Ana, Hoffnung')
  await until(() => editorText().includes('Hoffnung lässt nicht zuschanden werden'), 'the text on that day')
  expect(chip('Sermon').getAttribute('aria-checked')).toBe('true')
  // The photo went onto that day, not the one the page was opened on.
  expect(photoUploads()).toEqual(['2026-10-04'])
})

it('lays the photo onto the day without making it the cover', async () => {
  await show()
  await upload()
  await until(() => photoUploads().length === 1, 'the photo laid onto the day')
  await until(() => drafts().some((draft) => draft.body.cover), 'a draft with the cover')
  const cover = drafts().filter((draft) => draft.body.cover).at(-1)!.body.cover as string
  expect(cover.startsWith('illu:')).toBe(true)
  expect(cover).not.toContain(PAGE_PHOTO)
})

it('keeps the cover of a day the photo of the page arrives on an illustration', async () => {
  reading = { kind: 'sermon', reference: 'Pastorin Ana', date: '2026-10-04', text: 'Hoffnung' }
  await show({ kind: 'sermon' })
  await upload()
  await until(() => reference()?.value === 'Pastorin Ana', 'the passage on that day')
  await until(() => drafts().some((draft) => draft.url.includes('2026-10-04') && draft.body.cover), 'a draft of that day with the cover')
  const cover = drafts().filter((draft) => draft.url.includes('2026-10-04') && draft.body.cover).at(-1)!.body.cover as string
  expect(cover.startsWith('illu:')).toBe(true)
})

it('says when photo reading is not set up yet and leads to the settings', async () => {
  reading = { status: 409, code: 'hermes_no_key' }
  await show()
  await upload()
  await until(() => box.querySelector('[data-read-upload] [role=alert]'), 'the problem')
  expect(box.querySelector('[data-read-upload] a[href="/settings/hermes"]')?.textContent).toBe('Set up photo reading')
  expect(reference()?.value).toBe('')
  // Nothing was read: no photo laid onto the day either.
  expect(photoUploads()).toEqual([])
})
