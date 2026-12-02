/**
 * "Photo readings": every photo read with the person's own OpenRouter key, counted by the server. How many calls and
 * what they cost, this month and in all, and the newest calls one by one (when, read or not, tokens, cost, time).
 * The cost is what OpenRouter named for each call; a call it named none for shows a dash.
 */
import { Loader2, Receipt } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

import { ApiError, hermesApi, type ReadingTotals, type ReadingUsage } from '../api/client'
import { errorText } from '../lib/errors'
import { usd } from '../lib/money'
import { useAuth } from '../state/auth'

export function ReadingsPage() {
  const { t, i18n } = useTranslation()
  const { me } = useAuth()
  const [usage, setUsage] = useState<ReadingUsage | null>(null)
  const [problem, setProblem] = useState<string | null>(null)

  useEffect(() => {
    hermesApi.usage().then(setUsage, (error) => setProblem(error instanceof ApiError ? error.code : 'internal_error'))
  }, [])

  const zone = me?.profile?.timezone || undefined
  const when = (stamp: string) => new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short', timeZone: zone }).format(new Date(stamp))
  const number = (value: number) => new Intl.NumberFormat(i18n.language).format(value)

  return (
    <div className="page pb-28 lg:pb-12">
      <header className="pt-8 pb-6">
        <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">{t('readings.title')}</h1>
        <p className="mt-1 text-sm text-ink-2">{t('readings.intro')}</p>
      </header>
      {problem && (
        <p role="alert" className="rounded-xl border border-bad/40 bg-bad/10 px-3 py-2 text-sm text-bad">
          {errorText(problem)}
        </p>
      )}
      {!usage && !problem && (
        <p className="flex items-center gap-2 text-sm text-muted" role="status">
          <Loader2 size={16} className="animate-spin" aria-hidden /> {t('readings.loading')}
        </p>
      )}
      {usage && (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" data-reading-totals>
            <Totals label={t('readings.month')} totals={usage.month} usd={(value) => usd(value, i18n.language)} number={number} />
            <Totals label={t('readings.all')} totals={usage.all} usd={(value) => usd(value, i18n.language)} number={number} />
          </div>
          <section className="card mt-5 p-5">
            <h2 className="mb-3 font-display text-lg font-semibold">{t('readings.recent')}</h2>
            {usage.recent.length === 0 ? (
              <p className="text-sm text-muted">
                {t('readings.none')}{' '}
                <Link to="/settings/hermes" className="font-semibold text-accent underline">
                  {t('devotion.openSettings')}
                </Link>
              </p>
            ) : (
              <div className="-mx-2 overflow-x-auto">
                <table className="w-full text-left text-sm" data-reading-calls>
                  <thead>
                    <tr className="text-xs tracking-wide text-muted uppercase">
                      <th className="px-2 py-1.5 font-bold">{t('readings.when')}</th>
                      <th className="px-2 py-1.5 font-bold">{t('readings.result')}</th>
                      <th className="px-2 py-1.5 text-right font-bold">{t('readings.tokens')}</th>
                      <th className="px-2 py-1.5 text-right font-bold">{t('readings.seconds')}</th>
                      <th className="px-2 py-1.5 text-right font-bold">{t('readings.cost')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {usage.recent.map((call, index) => (
                      <tr key={`${call.at}-${index}`}>
                        <td className="px-2 py-2 whitespace-nowrap text-ink-2">{when(call.at)}</td>
                        <td className={`px-2 py-2 ${call.ok ? 'text-ink' : 'text-bad'}`}>{call.ok ? t('readings.read') : t('readings.failed')}</td>
                        <td className="px-2 py-2 text-right tabular-nums">{number(call.prompt_tokens + call.completion_tokens)}</td>
                        <td className="px-2 py-2 text-right tabular-nums">{call.seconds.toFixed(1)}</td>
                        <td className="px-2 py-2 text-right font-semibold tabular-nums">{call.cost === null ? '–' : usd(call.cost, i18n.language)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {usage.recent.length > 0 && <p className="mt-3 text-xs text-muted">{t('readings.model', { model: usage.recent[0].model })}</p>}
          </section>
        </>
      )}
    </div>
  )
}

function Totals({ label, totals, usd, number }: { label: string; totals: ReadingTotals; usd: (value: number) => string; number: (value: number) => string }) {
  const { t } = useTranslation()
  return (
    <section className="card p-5">
      <p className="flex items-center gap-2 text-xs font-bold tracking-wide text-muted uppercase">
        <Receipt size={14} aria-hidden /> {label}
      </p>
      <p className="mt-2 font-display text-3xl font-semibold tabular-nums" data-cost>
        {usd(totals.cost)}
      </p>
      <p className="mt-1 text-sm text-ink-2" data-calls>
        {t('readings.calls', { count: totals.calls })} · {t('readings.tokenCount', { count: totals.tokens, formatted: number(totals.tokens) })}
      </p>
    </section>
  )
}
