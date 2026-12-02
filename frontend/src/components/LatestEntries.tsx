/**
 * "Latest entries" on the home page, below the search: the person's last entries, the most recently created first
 * (an entry written today for an earlier day comes first too), seven of them, and a link to the whole journal. One line
 * per entry, as the search shows its finds; a tap opens the day.
 */
import { ArrowRight, History } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

import { ApiError, journalApi, type LatestDay } from '../api/client'
import { longDate } from '../lib/dates'
import { errorText } from '../lib/errors'
import { KindBadge } from './EntryKind'

/** How many entries the home page lists: about a week of writing. */
const LATEST_COUNT = 7

export function LatestEntries() {
  const { t, i18n } = useTranslation()
  const [days, setDays] = useState<LatestDay[] | null>(null)
  const [problem, setProblem] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    journalApi.latest(LATEST_COUNT).then(
      (found) => alive && setDays(found.days),
      (error) => alive && setProblem(error instanceof ApiError ? error.code : 'internal_error'),
    )
    return () => {
      alive = false
    }
  }, [])

  return (
    <section className="card p-4" aria-label={t('latestEntries.title')} data-latest-entries>
      <div className="mb-2 flex items-center gap-2">
        <History size={18} className="text-accent" aria-hidden />
        <h2 className="font-display text-lg font-semibold">{t('latestEntries.title')}</h2>
      </div>
      {problem && (
        <p role="alert" className="text-sm text-bad">
          {errorText(problem)}
        </p>
      )}
      {days && days.length === 0 && <p className="px-1 text-sm text-muted">{t('latestEntries.empty')}</p>}
      {days && days.length > 0 && (
        <>
          <ul className="divide-y divide-line">
            {days.map((day) => (
              <li key={day.date}>
                <Link to={`/tag/${day.date}`} className="block rounded-xl px-1 py-2.5 hover:bg-sheet-2" data-latest-entry={day.date}>
                  <span className="block text-xs font-bold tracking-wide text-muted uppercase">{longDate(day.date, i18n.language)}</span>
                  <KindBadge note={{ kind: day.kind ?? '', reference: day.reference ?? '' }} />
                  {day.title && <span className="block truncate font-semibold text-ink">{day.title}</span>}
                  {day.excerpt && <span className="line-clamp-2 block text-sm text-ink-2">{day.excerpt}</span>}
                </Link>
              </li>
            ))}
          </ul>
          <Link to="/tagebuch" className="mt-2 inline-flex items-center gap-1.5 px-1 text-sm font-semibold text-accent hover:underline">
            {t('latestEntries.all')} <ArrowRight size={15} aria-hidden />
          </Link>
        </>
      )}
    </section>
  )
}
