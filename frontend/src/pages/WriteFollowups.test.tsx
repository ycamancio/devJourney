/**
 * "Ask me first" on the writing page of a day (a past one too), where "Write it up" stands: the questions of
 * the AI, the answers as notes of that day with their question, then the AI writes from all notes. And the switch for
 * the family question under My account, Writing.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

import '../i18n'
import { changeLanguage } from '../i18n'
import { Markdown } from '../components/Markdown'
import { FamilyCard } from './settings/PersonalCards'
import WritePage from './WritePage'
import { idle, until } from '../test/wait'

const me = { name: 'jule', display_name: 'Jule', profile: { mode: 'light', layout: 'page', quick_start: false, journal: 'blog', timezone: 'Europe/Berlin', timezone_source: 'manual', family: false } }
const setMe = vi.fn()
vi.mock('../state/auth', () => ({ useAuth: () => ({ me, setMe }) }))

const DATE = '2026-10-01'
const NOTE = { id: 'n1', date: DATE, text: 'lena fand die idee mit dem board gut', unreadable: false, prompt: null, prompt_id: null, photo_id: null, created_at: '2026-10-01T07:40:00+00:00', updated_at: null }

type Call = { method: string; url: string; body: Record<string, unknown> | undefined }
let calls: Call[] = []
let notes: Record<string, unknown>[] = []
/** The page of the day; null: none yet. */
let page: Record<string, unknown> | null = null

function serve(): void {
  calls = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET'
      const body = init?.body ? JSON.parse(String(init.body)) : undefined
      calls.push({ method, url, body })
      const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } })
      if (url === `/api/days/${DATE}/draft`) return json(null)
      if (url === `/api/days/${DATE}`) return page ? json(page) : json({ detail: { code: 'not_found', message: 'x' } }, 404)
      if (url === '/api/ai') return json({ provider: 'local', to: '', model: 'm', mine: true, available: true })
      if (url === '/api/ai/followups') return json({ questions: [{ question: 'Was war die Idee?', note_id: 'n1', at: NOTE.created_at }] })
      if (url === '/api/ai/formulate') return json({ title: 'Das Board', text: 'Lena fand die Idee gut.', length: body!.length })
      if (url === '/api/notes' && method === 'POST') {
        const note = { ...NOTE, id: body!.id, text: body!.text, prompt: body!.prompt, created_at: '2026-10-07T18:00:00+00:00' }
        notes = [...notes, note]
        return json(note, 201)
      }
      if (url.startsWith('/api/notes')) return json(notes)
      if (url === '/api/me/preferences') return json({ ...me.profile, ...body })
      if (url.startsWith('/api/prompts/pool')) return json({ questions: [] })
      if (url.startsWith('/api/templates')) return json({ templates: [], default: null, revision: 0 })
      return json([])
    }),
  )
}

let root: Root
let box: HTMLDivElement

async function render(element: React.ReactElement, path = '/'): Promise<void> {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  box = document.createElement('div')
  document.body.appendChild(box)
  root = createRoot(box)
  await act(async () =>
    root.render(
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="*" element={element} />
        </Routes>
      </MemoryRouter>,
    ),
  )
  await idle()
}

beforeEach(async () => {
  await changeLanguage('de', false)
  page = null
  notes = [NOTE]
  serve()
})

afterEach(() => {
  act(() => root?.unmount())
  box?.remove()
  vi.unstubAllGlobals()
})


async function showWriting(): Promise<void> {
  box = document.createElement('div')
  document.body.appendChild(box)
  root = createRoot(box)
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  await act(async () =>
    root.render(
      <MemoryRouter initialEntries={[`/tag/${DATE}/schreiben`]}>
        <Routes>
          <Route path="/tag/:date/schreiben" element={<WritePage />} />
        </Routes>
      </MemoryRouter>,
    ),
  )
  await until(() => box.querySelector('[contenteditable]'), 'the editor')
  await idle()
}

const WRITTEN = { date: DATE, title: 'Tom & Jerry', text: 'Tom \\& Jerry \\&amp; Co.', tags: [], values: {}, cover: 'illu:baum.abend.herbst', cover_chosen: true, written_by: 'self', words: 4, revision: 3, created_at: '', updated_at: '2026-10-01T20:00:00+00:00' }

describe('a day that has a page already', () => {

  it('shows an escaped & of a short entry as written, in the reader and in the editor', async () => {
    page = WRITTEN
    await showWriting()
    expect(box.querySelector('[contenteditable]')!.textContent).toBe('Tom & Jerry &amp; Co.')
    act(() => root.unmount())
    box.remove()
    await render(<Markdown text={String(WRITTEN.text)} />)
    expect(box.textContent).toBe('Tom & Jerry &amp; Co.')
  })
})

describe('the family question under My account', () => {
  it('is off from the start, says what taking part means and what leaving does', async () => {
    await render(<FamilyCard />)
    expect(box.textContent).toContain('Take part in the family question')
    expect(box.textContent).toContain("Every day one question for everybody who takes part. You see the others' answers as soon as you have answered yourself.")
    expect(box.textContent).toContain('If you stop taking part, nobody sees your answers any more. What of them is in your notes stays.')
    const toggle = box.querySelector<HTMLElement>('[role=switch], input[type=checkbox]')!
    expect(toggle.getAttribute('aria-checked') ?? String((toggle as HTMLInputElement).checked)).toBe('false')
    await act(async () => toggle.click())
    await idle()
    expect(calls.filter((call) => call.url === '/api/me/preferences').map((call) => call.body)).toEqual([{ family: true }])
    expect(box.querySelector('[data-family-waits]')).toBeNull()
  })

  it('says that joining again on the day of leaving counts from tomorrow, as the server says', async () => {
    const before = me.profile
    me.profile = { ...before, family: true, family_waits: true } as typeof before
    try {
      await render(<FamilyCard />)
      expect(box.querySelector('[data-family-waits]')!.textContent).toBe('You take part again from tomorrow.')
      act(() => root.unmount())
      box.remove()
      me.profile = { ...before, family: false, family_waits: true } as typeof before
      await render(<FamilyCard />)
      expect(box.querySelector('[data-family-waits]')).toBeNull()
    } finally {
      me.profile = before
    }
  })
})
