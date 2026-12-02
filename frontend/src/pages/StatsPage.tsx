/**
 * The statistics: streaks first (they keep people writing), then the year as a calendar,
 * one value over time, the best and the worst day, the weekdays, what goes together, the tags and how the pages come
 * about. Everything is worked out by the server from the own days only; this page draws it. The value most of it is
 * about is the first one the person asks for, under whatever name they gave it.
 */
import { BookOpen, CalendarDays, Flame, Heart, History, Image, PenLine, Shield, Sparkles, Trophy } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

import { ApiError, statsApi, type Stats } from '../api/client'
import { ChartTip } from '../components/ChartTip'
import { YearAgo } from '../components/YearAgo'
import { addDays, longDate, monthName, weekdayShort } from '../lib/dates'
import { errorText } from '../lib/errors'
import type { Box } from '../lib/tip'


function Tile({ icon: Icon, label, value, sub, extra }: { icon: typeof Flame; label: string; value: ReactNode; sub?: string; extra?: ReactNode }) {
  return (
    <div className="card p-5">
      <div className="flex items-center gap-2 text-sm font-semibold text-muted">
        <Icon size={16} className="text-accent" aria-hidden /> {label}
      </div>
      <div className="mt-2 font-display text-4xl font-semibold tracking-tight">{value}</div>
      {sub && <div className="mt-1 text-xs text-muted">{sub}</div>}
      {extra}
    </div>
  )
}

function Panel({ title, text, extra, children }: { title: string; text?: string; extra?: ReactNode; children: ReactNode }) {
  return (
    <section className="card p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold">{title}</h2>
          {text && <p className="text-sm text-ink-2">{text}</p>}
        </div>
        {extra}
      </div>
      {children}
    </section>
  )
}

/** One decimal in the language of the page ("7,5"), a dash for nothing. */
function useFormat() {
  const { i18n } = useTranslation()
  const one = new Intl.NumberFormat(i18n.language, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
  return {
    decimal: (n: number | null) => (n === null ? '–' : one.format(n)),
    whole: (n: number) => n.toLocaleString(i18n.language),
  }
}

export function StatsPage() {
  const { t, i18n } = useTranslation()
  const [data, setData] = useState<Stats | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const format = useFormat()

  useEffect(() => {
    let live = true
    statsApi.get().then(
      (found) => live && setData(found),
      (error) => live && setProblem(error instanceof ApiError ? error.code : 'internal_error'),
    )
    return () => {
      live = false
    }
  }, [])

  const head = (
    <header>
      <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">{t('stats.title')}</h1>
      <p className="mt-1 text-ink-2">{t('stats.intro')}</p>
    </header>
  )
  if (!data)
    return (
      <div className="page space-y-6 pt-8 pb-28 lg:pb-12">
        {head}
        {problem ? <p className="text-sm text-bad">{errorText(problem)}</p> : <p className="text-sm text-muted">{t('stats.loading')}</p>}
      </div>
    )

  const { tiles } = data
  const unit = tiles.unit ?? 'days'
  const shields = tiles.shields ?? 0
  const rescues = (tiles.rescues ?? []).slice(0, 3)
  const longestSub = tiles.longest === 0 ? undefined : tiles.current === tiles.longest ? t('stats.tiles.stillOn') : t('stats.tiles.longestIn', { month: monthName(tiles.longest_end ?? data.today, i18n.language, (tiles.longest_end ?? data.today).slice(0, 4) !== data.today.slice(0, 4)) })

  return (
    <div className="page space-y-6 pt-8 pb-28 lg:pb-12">
      {head}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Tile
          icon={Flame}
          label={t('stats.tiles.streak')}
          value={t(`stats.tiles.${unit}`, { count: tiles.current })}
          sub={unit === 'weeks' && tiles.week ? t('stats.tiles.week', { count: tiles.week.count, goal: tiles.week.goal }) : tiles.today_done ? t('stats.tiles.todayDone') : t('stats.tiles.todayOpen')}
          extra={
            shields > 0 && (
              <div className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-accent" title={t(unit === 'days' ? 'stats.tiles.shieldDays' : 'stats.tiles.shieldWeeks')}>
                <Shield size={14} aria-hidden /> {t('stats.tiles.shields', { count: shields })}
              </div>
            )
          }
        />
        <Tile icon={Trophy} label={t('stats.tiles.longest')} value={t(`stats.tiles.${unit}`, { count: tiles.longest })} sub={longestSub} />
        <Tile icon={CalendarDays} label={t('stats.tiles.daysYear', { year: tiles.year })} value={format.whole(tiles.days_year)} sub={t('stats.tiles.inTotal', { count: tiles.days_total })} />
        <Tile icon={BookOpen} label={t('stats.tiles.words')} value={format.whole(tiles.words)} sub={t('stats.tiles.perDay', { count: tiles.words_per_day })} />
      </div>

      {rescues.length > 0 && (
        <ul className="space-y-1 text-sm text-ink-2" data-testid="rescues">
          {rescues.map((day) => (
            <li key={day} className="flex items-center gap-2">
              <Shield size={14} className="text-accent" aria-hidden />
              {t(unit === 'days' ? 'stats.tiles.rescuedDay' : 'stats.tiles.rescuedWeek', { date: longDate(day, i18n.language, day.slice(0, 4) !== data.today.slice(0, 4)) })}
            </li>
          ))}
        </ul>
      )}

      {data.unreadable > 0 && <p className="text-sm text-muted">{t('stats.unreadable', { count: data.unreadable })}</p>}

      {data.pages > 0 && <ReviewLinks />}

      {data.pages === 0 ? (
        <div className="card p-6 text-ink-2">{t('stats.empty')}</div>
      ) : (
        <>
          <YearCalendar data={data} />

          <div className="grid gap-6 lg:grid-cols-2">
            <Tags data={data} />
            <Panel title={t('stats.writing.title')} text={t('stats.writing.text')}>
              <WritingSplit writing={data.writing} />
            </Panel>
          </div>

          {data.year_ago && <YearAgo day={data.year_ago} roomy />}
        </>
      )}
    </div>
  )
}

/** The way into looking back: last week, last month (`/rueckblick`). */
function ReviewLinks() {
  const { t } = useTranslation()
  const link = 'inline-flex h-8 items-center justify-center gap-2 rounded-full bg-accent-soft px-3.5 text-sm font-semibold text-accent transition hover:brightness-[0.98]'
  return (
    <section className="card flex flex-wrap items-center justify-between gap-4 p-5" data-review-links>
      <div className="flex items-center gap-3">
        <History size={20} className="shrink-0 text-accent" aria-hidden />
        <div>
          <h2 className="font-display text-lg font-semibold">{t('review.statsTitle')}</h2>
          <p className="text-sm text-ink-2">{t('review.statsText')}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Link to="/rueckblick/woche" className={link}>
          {t('review.lastWeek')}
        </Link>
        <Link to="/rueckblick/monat" className={link}>
          {t('review.lastMonth')}
        </Link>
      </div>
    </section>
  )
}

// --- the year as a calendar: one square per day, darker for a higher value ----------------------------------------------

function YearCalendar({ data }: { data: Stats }) {
  const { t, i18n } = useTranslation()
  // Ratings are gone from the devotional journal: the calendar shows only which days were written.
  /** The square pointed at, and where it is in the window: the tooltip is drawn there, outside the card. */
  const [hover, setHover] = useState<{ date: string; anchor: Box } | null>(null)
  const dismiss = useCallback(() => setHover(null), [])
  const { calendar, today } = data
  const byDate = new Map(calendar.days.map((day) => [day.date, day]))
  const cell = 15
  const gap = 3
  const left = 28
  const top = 18
  const cols = Array.from({ length: calendar.weeks }, (_, w) => Array.from({ length: 7 }, (_, d) => addDays(calendar.start, w * 7 + d)))
  const level = (date: string) => {
    const day = byDate.get(date)
    if (!day) return 0
    return day.written ? 4 : 0
  }
  const opacity = [0, 0.25, 0.45, 0.7, 1]
  const width = left + calendar.weeks * (cell + gap)
  const hovered = hover ? byDate.get(hover.date) : undefined
  // On a narrow screen the calendar scrolls sideways inside its card; it opens at today, not half a year ago.
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (box.current) box.current.scrollLeft = box.current.scrollWidth
  }, [])
  const show = (date: string, target: SVGRectElement) => {
    const c = target.getBoundingClientRect()
    setHover({ date, anchor: { left: c.left, top: c.top, width: c.width, height: c.height } })
  }
  // Monday, Wednesday and Friday, named in the language of the page.
  const labels = [0, 2, 4] as const
  return (
    <Panel
      title={t('stats.calendar.title')}
      text={t('stats.calendar.textWritten')}
    >
      <div ref={box} className="relative overflow-x-auto">
        <svg viewBox={`0 0 ${width} ${top + 7 * (cell + gap)}`} className="w-full min-w-[30rem]" role="img" aria-label={t('stats.calendar.label', { count: calendar.weeks })}>
          {cols.map((days, w) => {
            const first = days[0]
            return Number(first.slice(8, 10)) <= 7 ? (
              <text key={`m${w}`} x={left + w * (cell + gap)} y={11} className="fill-[var(--muted)] text-[9px] font-semibold">
                {monthName(first, i18n.language).slice(0, 3)}
              </text>
            ) : null
          })}
          {labels.map((weekday, i) => (
            <text key={weekday} x={0} y={top + (i * 2 + 1) * (cell + gap) - 4} className="fill-[var(--muted)] text-[9px]">
              {weekdayShort(weekday, i18n.language)}
            </text>
          ))}
          {cols.map((days, w) =>
            days.map((date, d) => {
              if (date > today) return null
              const l = level(date)
              return (
                <rect
                  key={date}
                  x={left + w * (cell + gap)}
                  y={top + d * (cell + gap)}
                  width={cell}
                  height={cell}
                  rx={3.5}
                  fill={l ? 'var(--accent)' : 'var(--sheet-2)'}
                  fillOpacity={l ? opacity[l] : 1}
                  stroke={date === today ? 'var(--ink)' : 'none'}
                  strokeWidth={1.5}
                  data-date={date}
                  onMouseEnter={(ev) => show(date, ev.currentTarget)}
                  onMouseLeave={() => setHover(null)}
                  onClick={(ev) => (hover?.date === date ? setHover(null) : show(date, ev.currentTarget))}
                />
              )
            }),
          )}
        </svg>
      </div>
      {hover && (
        <ChartTip anchor={hover.anchor} onDismiss={dismiss}>
          <span className="font-semibold">{longDate(hover.date, i18n.language)}</span>
          <br />
          <span className="line-clamp-4 block">
            {hovered
              ? hovered.title || t('journal.untitled')
              : t('stats.calendar.nothingWritten')}
          </span>
        </ChartTip>
      )}
      <div className="mt-3 flex items-center justify-end gap-1.5 text-xs text-muted">
        {t('stats.calendar.nothing')}
        {opacity.map((o, i) => (
          <span key={i} className="h-3 w-3 rounded-[3px]" style={{ background: i ? 'var(--accent)' : 'var(--sheet-2)', opacity: i ? o : 1 }} />
        ))}
        {t('stats.calendar.legendWritten')}
      </div>
    </Panel>
  )
}
// --- the weekdays: the value on average per day of the week ------------------------------------------------------------
function Tags({ data }: { data: Stats }) {
  const { t } = useTranslation()
  const max = data.tags[0]?.count ?? 1
  return (
    <Panel title={t('stats.tags.title')}>
      {data.tags.length === 0 ? (
        <p className="text-sm text-muted">{t('stats.tags.none')}</p>
      ) : (
        <ul className="space-y-2">
          {data.tags.map(({ tag, count }) => (
            <li key={tag} className="flex items-center gap-3 text-sm">
              <span className="w-24 truncate font-semibold">#{tag}</span>
              <div className="h-3 flex-1 overflow-hidden rounded-full bg-sheet-2">
                <div className="h-full rounded-full bg-accent" style={{ width: `${(count / max) * 100}%` }} />
              </div>
              <span className="w-8 text-right text-muted tabular-nums">{count}</span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

function WritingSplit({ writing }: { writing: Stats['writing'] }) {
  const { t } = useTranslation()
  const rows = [
    { icon: Sparkles, label: t('stats.writing.ai'), n: writing.ai },
    { icon: PenLine, label: t('stats.writing.self'), n: writing.self },
    { icon: Image, label: t('stats.writing.photos'), n: writing.photos },
    { icon: Heart, label: t('stats.writing.shared'), n: writing.shared },
  ]
  return (
    <ul className="divide-y divide-line">
      {rows.map(({ icon: Icon, label, n }) => (
        <li key={label} className="flex items-center gap-3 py-2.5 text-sm">
          <Icon size={16} className="text-accent" aria-hidden />
          <span className="flex-1">{label}</span>
          <span className="font-bold tabular-nums">{n}</span>
          <span className="w-12 text-right text-xs text-muted tabular-nums">{writing.total ? Math.round((n / writing.total) * 100) : 0} %</span>
        </li>
      ))}
    </ul>
  )
}