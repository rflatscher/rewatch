// The filter button of "up next" and the library, with the dialog behind it:
// streaming service, genre and the order of shows.
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useStreamingServices } from '../api/hooks'
import { ALL, MINE, type FilterChoice, type Kind, type ShowSort, type useLibraryFilters } from '../lib/library-filters'

type Filters = ReturnType<typeof useLibraryFilters>

function PillGroup<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string
  value: T
  onChange: (value: T) => void
  options: [T, string][]
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-col gap-2">
      <div className="text-muted text-[13px] font-bold">{label}</div>
      <div className="flex flex-wrap gap-1.5">
        {options.map(([key, text]) => (
          <button
            key={key}
            type="button"
            aria-pressed={value === key}
            onClick={() => onChange(key)}
            className={`max-w-full truncate rounded-full border px-3.5 py-1.5 text-[12px] font-extrabold transition-colors ${
              value === key ? 'border-accent bg-accent text-ink' : 'text-muted border-border bg-transparent'
            }`}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  )
}

/** Mounted only while open, so its draft always starts from what applies now. */
function FilterDialog({
  filters,
  kind,
  sortable,
  onClose,
}: {
  filters: Filters
  kind: Kind
  sortable: boolean
  onClose: () => void
}) {
  const { t } = useTranslation()
  const { mine, genres } = filters
  const [draft, setDraft] = useState<FilterChoice>({
    service: filters.service[kind],
    genre: filters.genre[kind],
    sort: filters.sort,
  })
  const { data: services } = useStreamingServices(filters.region, mine.length > 0)
  const named = (services ?? []).filter((s) => mine.includes(s.id))

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('filters.title')}
        onClick={(e) => e.stopPropagation()}
        className="bg-surface flex max-h-[85dvh] w-full max-w-md flex-col gap-4 rounded-t-3xl border border-line p-6 sm:rounded-3xl"
      >
        <div className="text-lg font-extrabold">{t('filters.title')}</div>
        <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto">
          {mine.length > 0 && (
            <PillGroup
              label={t('filters.service')}
              value={draft.service}
              onChange={(service) => setDraft({ ...draft, service })}
              options={[
                [ALL, t('filters.allServices')],
                [MINE, t('filters.myServices')],
                ...named.map((s): [string, string] => [String(s.id), s.name]),
              ]}
            />
          )}
          {genres[kind].length > 0 && (
            <PillGroup
              label={t('filters.genre')}
              value={draft.genre}
              onChange={(genre) => setDraft({ ...draft, genre })}
              options={[[ALL, t('filters.allGenres')], ...genres[kind].map((g): [string, string] => [g, g])]}
            />
          )}
          {sortable && (
            <PillGroup<ShowSort>
              label={t('filters.sort')}
              value={draft.sort}
              onChange={(sort) => setDraft({ ...draft, sort })}
              options={[
                ['recent', t('filters.sortRecent')],
                ['fewest', t('filters.sortFewest')],
                ['most', t('filters.sortMost')],
              ]}
            />
          )}
        </div>
        <div className="flex flex-none gap-2.5">
          <button
            type="button"
            onClick={() => {
              filters.clear(kind)
              onClose()
            }}
            className="bg-card flex-1 rounded-[14px] border border-line py-3.5 text-[15px] font-extrabold"
          >
            {t('filters.clear')}
          </button>
          <button
            type="button"
            onClick={() => {
              filters.apply(kind, draft)
              onClose()
            }}
            className="bg-accent text-ink flex-1 rounded-[14px] py-3.5 text-[15px] font-extrabold"
          >
            {t('filters.apply')}
          </button>
        </div>
      </div>
    </div>
  )
}

/** Sits beside a search field and takes its height. */
export function LibraryFilters({ filters, kind, sortable }: { filters: Filters; kind: Kind; sortable: boolean }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const active = filters.isActive(kind, sortable)

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={active ? t('filters.titleActive') : t('filters.title')}
        onClick={() => setOpen(true)}
        className={`ml-auto flex w-12 flex-none items-center justify-center self-stretch rounded-[14px] border transition-colors ${
          active ? 'border-accent bg-accent text-ink' : 'bg-card text-muted border-white/8'
        }`}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden>
          <path
            d="M4 5h16l-6.2 7.4V19l-3.6-2v-4.6z"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      {open && <FilterDialog filters={filters} kind={kind} sortable={sortable} onClose={() => setOpen(false)} />}
    </>
  )
}
