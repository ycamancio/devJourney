/**
 * The gallery of the background pictures: every illustration a day's cover can have (`covers/drawings.tsx`), with the
 * same search and filters as the cover picker. A tap opens the picture large.
 */
import { ImageIcon, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Dialog } from '../components/Dialog'
import { Illustration, useIlluName } from '../covers/drawings'
import { ALL_ILLUS, GROUPS, MOTIFS, SEASONS, TIMES, type Season, type Time } from '../covers/suggest'

export function BackgroundsPage() {
  const { t } = useTranslation()
  const illuName = useIlluName()
  const [group, setGroup] = useState<string | null>(null)
  const [hour, setHour] = useState<Time | null>(null)
  const [season, setSeason] = useState<Season | null>(null)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const list = useMemo(
    () =>
      ALL_ILLUS.filter((id) => {
        const [m, tt, s] = id.split('.')
        const motif = MOTIFS.find((x) => x.id === m)
        return (!group || motif?.group === group) && (!hour || tt === hour) && (!season || s === season) && (!query || illuName(id).toLowerCase().includes(query.trim().toLowerCase()))
      }),
    [group, hour, season, query, illuName],
  )
  const chip = (on: boolean) => `rounded-full px-3 py-1 text-xs font-bold transition ${on ? 'bg-accent text-accent-ink' : 'bg-sheet-2 text-ink-2 hover:bg-accent-soft'}`
  return (
    <div className="page pb-28 lg:pb-12">
      <header className="pt-8 pb-6">
        <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">{t('backgrounds.title')}</h1>
        <p className="mt-1 text-sm text-ink-2">{t('backgrounds.intro', { count: ALL_ILLUS.length })}</p>
      </header>
      <div className="sticky top-0 z-10 -mx-4 space-y-2 border-b border-line bg-paper/95 px-4 py-3 backdrop-blur">
        <label className="flex items-center gap-2 rounded-full border border-line bg-sheet px-3 py-1.5">
          <Search size={15} className="text-muted" aria-hidden />
          <input
            value={query}
            maxLength={60}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('covers.search')}
            aria-label={t('covers.searchLabel')}
            className="min-w-0 flex-1 bg-transparent text-sm text-ink placeholder:text-muted focus:outline-none"
          />
          <span className="text-xs whitespace-nowrap text-muted">{t('covers.count', { count: list.length })}</span>
        </label>
        <div className="flex flex-wrap gap-1.5">
          <button type="button" className={chip(!group)} onClick={() => setGroup(null)} aria-pressed={!group}>
            {t('covers.allMotifs')}
          </button>
          {GROUPS.map((g) => (
            <button key={g} type="button" className={chip(group === g)} onClick={() => setGroup(group === g ? null : g)} aria-pressed={group === g}>
              {t(`covers.groups.${g}`)}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {TIMES.map((id) => (
            <button key={id} type="button" className={chip(hour === id)} onClick={() => setHour(hour === id ? null : id)} aria-pressed={hour === id}>
              {t(`covers.times.${id}`)}
            </button>
          ))}
          <span className="mx-1 w-px bg-line" />
          {SEASONS.map((id) => (
            <button key={id} type="button" className={chip(season === id)} onClick={() => setSeason(season === id ? null : id)} aria-pressed={season === id}>
              {t(`covers.seasons.${id}`)}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" data-backgrounds>
        {list.map((id) => (
          <button key={id} type="button" onClick={() => setOpen(id)} className="group text-left">
            <span className="block overflow-hidden rounded-xl transition group-hover:-translate-y-0.5">
              <Illustration id={id} className="block aspect-[16/11] w-full" />
            </span>
            <span className="mt-1 block truncate text-xs text-muted">{illuName(id)}</span>
          </button>
        ))}
      </div>
      {list.length === 0 && (
        <p className="py-8 text-center text-sm text-muted">
          <ImageIcon size={18} className="mx-auto mb-1" /> {t('covers.nothing')}
        </p>
      )}
      {open && (
        <Dialog title={illuName(open)} onClose={() => setOpen(null)} wide>
          <Illustration id={open} className="block aspect-[16/11] w-full rounded-xl" />
        </Dialog>
      )}
    </div>
  )
}
