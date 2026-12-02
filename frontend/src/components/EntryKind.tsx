/**
 * The three kinds of devotional entry (a Bible reading, a prayer time, a sermon heard): the chips to choose one, the
 * small badge an entry carries, and reading a photographed entry with Hermes ("Upload photo").
 */
import { BookOpen, Camera, HandHeart, Loader2, Mic, PenLine } from 'lucide-react'
import { useRef, useState, type ComponentType } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router-dom'

import { ApiError, ENTRY_KINDS, hermesApi, type EntryKind, type HermesReading, type Note } from '../api/client'
import { errorText } from '../lib/errors'
import { usd } from '../lib/money'
import { PHOTO_ACCEPT } from '../lib/upload'

const KIND_ICONS: Record<EntryKind, ComponentType<{ size?: number; className?: string; 'aria-hidden'?: boolean }>> = {
  bible: BookOpen,
  prayer: HandHeart,
  sermon: Mic,
}

/** Choose the kind of entry: one of three, or none. */
export function KindChips({ kind, onChange, compact = false }: { kind: EntryKind | ''; onChange: (kind: EntryKind | '') => void; compact?: boolean }) {
  const { t } = useTranslation()
  return (
    <div role="radiogroup" aria-label={t('devotion.kindLabel')} className="flex flex-wrap gap-1.5">
      {ENTRY_KINDS.map((value) => {
        const Icon = KIND_ICONS[value]
        const on = kind === value
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(on ? '' : value)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 ${compact ? 'h-7 text-xs' : 'h-8 text-sm'} font-semibold transition ${on ? 'bg-accent text-accent-ink shadow-soft' : 'bg-sheet-2 text-ink-2 hover:bg-accent-soft hover:text-accent'}`}
          >
            <Icon size={compact ? 13 : 15} aria-hidden /> {t(`devotion.kind.${value}`)}
          </button>
        )
      })}
    </div>
  )
}

/** The field for the passage or the preacher; its hint follows the kind chosen. */
export function ReferenceField({ kind, value, onChange }: { kind: EntryKind | ''; value: string; onChange: (value: string) => void }) {
  const { t } = useTranslation()
  if (!kind) return null
  return (
    <input
      value={value}
      maxLength={300}
      onChange={(event) => onChange(event.target.value)}
      aria-label={t(`devotion.reference.${kind}`)}
      placeholder={t(`devotion.reference.${kind}`)}
      className="h-9 w-full rounded-xl border border-line bg-sheet px-3 text-sm text-ink placeholder:text-muted focus:border-accent focus:outline-none"
    />
  )
}

/** What an entry is, above its text: the kind and its reference. */
export function KindBadge({ note }: { note: Pick<Note, 'kind' | 'reference'> }) {
  const { t } = useTranslation()
  if (!note.kind && !note.reference) return null
  const Icon = note.kind ? KIND_ICONS[note.kind] : null
  return (
    <p className="mb-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs" data-entry-kind={note.kind || undefined}>
      {note.kind && Icon && (
        <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2 py-0.5 font-bold text-accent">
          <Icon size={12} aria-hidden /> {t(`devotion.kind.${note.kind}`)}
        </span>
      )}
      {note.reference && <span className="font-serif text-ink-2 italic">{note.reference}</span>}
    </p>
  )
}

/** "Upload photo" for a Bible reading or a sermon: the person picks or takes a photo of the page, it is read with their
 * own OpenRouter key, and what was read fills the entry: the passage or preacher, the date, the text. The page lays the
 * photo itself onto the day (`onRead` gets it along). */
export function ReadUploadButton({ onRead }: { onRead: (reading: HermesReading, photo: File) => void }) {
  const { t, i18n } = useTranslation()
  const file = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<{ code: string; values: Record<string, unknown> } | null>(null)
  /** What the last reading took and cost, shown under the button until the next one. */
  const [last, setLast] = useState<{ seconds: number; cost: number | null } | null>(null)
  const read = async (picked: File) => {
    setBusy(true)
    setProblem(null)
    setLast(null)
    try {
      const reading = await hermesApi.readUpload(picked)
      setLast({ seconds: reading.seconds ?? 0, cost: reading.cost ?? null })
      onRead(reading, picked)
    } catch (error) {
      setProblem(error instanceof ApiError ? { code: error.code, values: error.values } : { code: 'internal_error', values: {} })
    } finally {
      setBusy(false)
    }
  }
  const setup = problem && (problem.code === 'hermes_no_key' || problem.code === 'hermes_no_model' || problem.code === 'hermes_key_refused')
  return (
    <div data-read-upload>
      <button
        type="button"
        onClick={() => file.current?.click()}
        disabled={busy}
        className="inline-flex h-9 items-center gap-1.5 rounded-full bg-accent-soft px-3.5 text-sm font-semibold text-accent transition hover:brightness-[0.98] disabled:opacity-60"
      >
        {busy ? <Loader2 size={15} className="animate-spin" aria-hidden /> : <Camera size={15} aria-hidden />} {busy ? t('devotion.reading') : t('devotion.uploadPhoto')}
      </button>
      {!busy && !problem && !last && <span className="ml-2 text-xs text-muted">{t('devotion.uploadHint')}</span>}
      {!busy && last && (
        <span className="ml-2 text-xs text-muted" data-reading-cost>
          {last.cost === null ? t('devotion.readIn', { seconds: last.seconds.toFixed(1) }) : t('devotion.readCost', { seconds: last.seconds.toFixed(1), cost: usd(last.cost, i18n.language) })}{' '}
          <Link to="/leituras" className="underline hover:text-ink">
            {t('devotion.usageLink')}
          </Link>
        </span>
      )}
      <input
        ref={file}
        type="file"
        accept={PHOTO_ACCEPT}
        className="hidden"
        aria-label={t('devotion.uploadPhoto')}
        onChange={(e) => {
          const picked = e.target.files?.[0]
          e.target.value = ''
          if (picked) void read(picked)
        }}
      />
      {problem && (
        <p role="alert" className="mt-1 text-sm text-bad">
          {errorText(problem.code, problem.values)}
          {typeof problem.values.said === 'string' && problem.values.said ? ` (${problem.values.said})` : ''}{' '}
          {setup && (
            <Link to="/settings/hermes" className="font-semibold underline">
              {t('devotion.openSettings')}
            </Link>
          )}
        </p>
      )}
    </div>
  )
}

/** "Write an entry" on "Today": straight to the writing page of the day, as a Bible reading, a prayer or a sermon,
 * with the template of that kind. For a whole entry instead of a quick note. */
export function WriteEntryCard({ date, written, locked }: { date: string; written: boolean; locked: boolean }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  if (locked) return null
  return (
    <section className="card p-4" data-write-entry>
      <div className="mb-3 flex items-center gap-2">
        <PenLine size={18} className="text-accent" aria-hidden />
        <h2 className="font-display text-lg font-semibold">{written ? t('devotion.writeContinue') : t('devotion.writeTitle')}</h2>
      </div>
      <p className="mb-3 text-sm text-ink-2">{t('devotion.writeText')}</p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {ENTRY_KINDS.map((kind) => {
          const Icon = KIND_ICONS[kind]
          return (
            <button
              key={kind}
              type="button"
              onClick={() => navigate(`/tag/${date}/schreiben`, { state: { kind } })}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-accent-soft px-4 text-[0.95rem] font-semibold text-accent transition hover:brightness-[0.98]"
            >
              <Icon size={18} aria-hidden /> {t(`devotion.kind.${kind}`)}
            </button>
          )
        })}
      </div>
    </section>
  )
}
