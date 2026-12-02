/**
 * The home page: the greeting, the card to write today's devotional (a Bible reading, a prayer time, a sermon), and
 * below it the search for earlier devotionals by book of the Bible, word or date (`components/DevotionalSearch.tsx`),
 * and after that the latest entries, the most recently created first (`components/LatestEntries.tsx`).
 * The same in every layout.
 */
import { useTranslation } from 'react-i18next'

import { DevotionalSearch } from '../components/DevotionalSearch'
import { WriteEntryCard } from '../components/EntryKind'
import { LatestEntries } from '../components/LatestEntries'
import { longDate } from '../lib/dates'
import { errorText } from '../lib/errors'
import { useAuth } from '../state/auth'
import { useToday, type TodayState } from '../state/today'

/** Morning until eleven, the day until six, then the evening: the greeting of "Today". */
// eslint-disable-next-line react-refresh/only-export-components
export function greetingOf(hour: number): 'morning' | 'day' | 'evening' {
  return hour < 11 ? 'morning' : hour < 18 ? 'day' : 'evening'
}

export function TodayPage({ now }: { now?: Date }) {
  const today = useToday()
  const data = today.data
  return (
    <div className="page space-y-5 pb-28 lg:pb-12">
      <Header now={now} today={today} />
      {today.problem && (
        <p role="alert" className="rounded-xl border border-bad/40 bg-bad/10 px-3 py-2 text-sm text-bad">
          {errorText(today.problem, today.problemValues)}
        </p>
      )}
      {data && <WriteEntryCard date={data.date} written={Boolean(data.day?.text.trim())} locked={Boolean(data.day?.locked)} />}
      <DevotionalSearch />
      <LatestEntries />
    </div>
  )
}

function Header({ now, today }: { now?: Date; today: TodayState }) {
  const { t, i18n } = useTranslation()
  const { me } = useAuth()
  const moment = now ?? new Date()
  const date = today.data?.date
  const name = me?.display_name || me?.name || ''
  return (
    <header className="pt-8 pb-1">
      <p className="text-sm font-semibold tracking-wide text-muted uppercase">
        {date ? longDate(date, i18n.language) : new Intl.DateTimeFormat(i18n.language, { weekday: 'long', day: 'numeric', month: 'long' }).format(moment)}
      </p>
      <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">{t(`today.greeting.${greetingOf(moment.getHours())}`, { name })}</h1>
    </header>
  )
}
