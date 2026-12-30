// Dropdowns to filter by streaming service and genre and to order shows, shared
// by "up next" and the library.
import { useTranslation } from 'react-i18next'
import { useStreamingServices } from '../api/hooks'
import { ALL, MINE, type Kind, type ShowSort, type useLibraryFilters } from '../lib/library-filters'

function PillSelect({
  label,
  value,
  active,
  onChange,
  options,
}: {
  label: string
  value: string
  active: boolean
  onChange: (value: string) => void
  options: [string, string][]
}) {
  return (
    <span className={`relative inline-flex max-w-full lg:max-w-44 ${active ? 'text-ink' : 'text-muted'}`}>
      <select
        value={value}
        aria-label={label}
        onChange={(e) => onChange(e.target.value)}
        className={`max-w-full cursor-pointer appearance-none truncate rounded-full border py-1.5 pr-7 pl-3.5 text-[12px] font-extrabold transition-colors ${
          active ? 'border-accent bg-accent' : 'border-border bg-transparent'
        }`}
      >
        {options.map(([key, text]) => (
          // The open list may be drawn by the page and would inherit the pill's colours.
          <option key={key} value={key} className="bg-card text-text">
            {text}
          </option>
        ))}
      </select>
      <span aria-hidden className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-[9px]">
        ▼
      </span>
    </span>
  )
}

/**
 * `place`: on wide screens the dropdowns sit at the right of the search field;
 * phones have no room there and show them further down.
 */
export function LibraryFilters({
  filters,
  kind,
  sortable,
  place,
}: {
  filters: ReturnType<typeof useLibraryFilters>
  kind: Kind
  sortable: boolean
  place: 'beside-search' | 'below'
}) {
  const { t } = useTranslation()
  const { mine, service, genre, genres, sort } = filters
  const { data: services } = useStreamingServices(filters.region, mine.length > 0)
  const named = (services ?? []).filter((s) => mine.includes(s.id))

  return (
    <div
      className={
        place === 'below' ? 'flex flex-wrap gap-1.5 py-0.5 lg:hidden' : 'ml-auto hidden flex-none gap-1.5 lg:flex'
      }
    >
      {mine.length > 0 && (
        <PillSelect
          label={t('filters.service')}
          value={service}
          active={service !== ALL}
          onChange={filters.setService}
          options={[
            [ALL, t('filters.allServices')],
            [MINE, t('filters.myServices')],
            ...named.map((s): [string, string] => [String(s.id), s.name]),
            // Still being loaded, or no longer listed for the country.
            ...(service !== ALL && service !== MINE && !named.some((s) => String(s.id) === service)
              ? [[service, '…'] as [string, string]]
              : []),
          ]}
        />
      )}
      {genres[kind].length > 0 && (
        <PillSelect
          label={t('filters.genre')}
          value={genre[kind]}
          active={genre[kind] !== ALL}
          onChange={filters.setGenre[kind]}
          options={[[ALL, t('filters.allGenres')], ...genres[kind].map((g): [string, string] => [g, g])]}
        />
      )}
      {sortable && (
        <PillSelect
          label={t('filters.sort')}
          value={sort}
          active={sort !== 'recent'}
          onChange={(v) => filters.setSort(v as ShowSort)}
          options={[
            ['recent', t('filters.sortRecent')],
            ['fewest', t('filters.sortFewest')],
            ['most', t('filters.sortMost')],
          ]}
        />
      )}
    </div>
  )
}
