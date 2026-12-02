/**
 * The search for earlier devotionals on the home page: a book of the Bible ("John", "Psalm 23"), a word of the text,
 * or a date ("2026-11-30", "30.11.2026", "Nov 30", "November 2026"). The server searches (`POST /api/search`): the
 * references of entries, titles, texts, tags and notes, and the dates. One line per day, newest first; a tap opens it.
 */
import { BookOpen, CalendarDays, Loader2, Search, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

import { ApiError, journalApi, type SearchHit, type SearchResult } from '../api/client'
import { longDate } from '../lib/dates'
import { errorText } from '../lib/errors'

/** How long typing rests before the search goes out: a search opens every page, so not one per letter. */
const PAUSE_MS = 400

type Line = { date: string; title: string; detail: string; hit: SearchHit }

/** One line per day, the first (best) hit of the day: the server sorts newest day first, date and reference first. */
// eslint-disable-next-line react-refresh/only-export-components
export function linesOf(result: SearchResult): Line[] {
  const lines: Line[] = []
  const seen = new Set<string>()
  for (const hit of result.results) {
    const day = result.days[hit.date]
    // Notes are not part of the app any more: a day with notes and no page is not a devotional, a note (its text, its
    // reference) no reason to list a day.
    if (hit.kind === 'note' || hit.note_id || !day || seen.has(hit.date)) continue
    seen.add(hit.date)
    const title = day.title || (hit.kind === 'reference' || hit.kind === 'date' ? hit.snippet : '')
    const detail = hit.kind === 'title' || hit.kind === 'date' ? day.excerpt : hit.snippet
    lines.push({ date: hit.date, title, detail: detail === title ? '' : detail, hit })
  }
  return lines
}

export function DevotionalSearch() {
  const { t, i18n } = useTranslation()
  const [text, setText] = useState('')
  const query = text.trim()
  const [found, setFound] = useState<SearchResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  useEffect(() => {
    if (!query) {
      setFound(null)
      setBusy(false)
      setProblem(null)
      return
    }
    setBusy(true)
    let alive = true
    const timer = window.setTimeout(() => {
      journalApi.search(query).then(
        (result) => {
          if (!alive) return
          setFound(result)
          setProblem(null)
          setBusy(false)
        },
        (error) => {
          if (!alive) return
          setProblem(error instanceof ApiError ? error.code : 'internal_error')
          setBusy(false)
        },
      )
    }, PAUSE_MS)
    return () => {
      alive = false
      window.clearTimeout(timer)
    }
  }, [query])

  const lines = useMemo(() => (found ? linesOf(found) : []), [found])

  return (
    <section className="card p-4" aria-label={t('homeSearch.title')} data-devotional-search>
      <div className="mb-3 flex items-center gap-2">
        <Search size={18} className="text-accent" aria-hidden />
        <h2 className="font-display text-lg font-semibold">{t('homeSearch.title')}</h2>
      </div>
      <label className="flex items-center gap-2 rounded-full border border-line bg-paper px-4 py-2.5 focus-within:border-accent">
        {busy ? <Loader2 size={17} className="animate-spin text-muted" aria-hidden /> : <Search size={17} className="text-muted" aria-hidden />}
        <input
          type="search"
          value={text}
          maxLength={200}
          onChange={(e) => setText(e.target.value)}
          placeholder={t('homeSearch.placeholder')}
          aria-label={t('homeSearch.title')}
          className="min-w-0 flex-1 bg-transparent text-ink placeholder:text-muted focus:outline-none [&::-webkit-search-cancel-button]:hidden"
        />
        {text && (
          <button type="button" onClick={() => setText('')} className="rounded-full p-0.5 text-muted hover:text-ink" aria-label={t('homeSearch.clear')}>
            <X size={16} />
          </button>
        )}
      </label>
      {!query && <p className="mt-2 px-1 text-xs text-muted">{t('homeSearch.hint')}</p>}
      {problem && (
        <p role="alert" className="mt-3 text-sm text-bad">
          {errorText(problem)}
        </p>
      )}
      {query && found && !busy && !problem && (
        <div className="mt-3" data-search-results>
          <p className="mb-1 px-1 text-xs text-muted" role="status">
            {lines.length === 0 ? t('homeSearch.nothing') : found.more ? t('homeSearch.countMore', { count: lines.length }) : t('homeSearch.count', { count: lines.length })}
          </p>
          <ul className="divide-y divide-line">
            {lines.map((line) => {
              const Icon = line.hit.kind === 'date' ? CalendarDays : BookOpen
              return (
                <li key={line.date}>
                  <Link to={`/tag/${line.date}`} className="flex items-start gap-3 rounded-xl px-1 py-2.5 hover:bg-sheet-2">
                    <Icon size={17} className="mt-0.5 shrink-0 text-accent" aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-bold tracking-wide text-muted uppercase">{longDate(line.date, i18n.language)}</span>
                      {line.title && <span className="block truncate font-semibold text-ink">{line.title}</span>}
                      {line.detail && <span className="line-clamp-2 block text-sm text-ink-2">{line.detail}</span>}
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </section>
  )
}
