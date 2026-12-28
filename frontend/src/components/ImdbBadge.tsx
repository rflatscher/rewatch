// IMDb score linking to the title's page there. Without a score (no OMDb key,
// unrated title) it stays a plain link; without an IMDb id it is not shown.
import { useTranslation } from 'react-i18next'
import { useImdb } from '../api/hooks'
import { INTL_LOCALE, toLang } from '../i18n'

export default function ImdbBadge({ kind, tmdbId }: { kind: 'shows' | 'movies'; tmdbId: number }) {
  const { i18n } = useTranslation()
  const { data } = useImdb(kind, tmdbId)
  if (!data?.imdbId) return null

  const locale = INTL_LOCALE[toLang(i18n.language)]
  return (
    <a
      href={`https://www.imdb.com/title/${data.imdbId}/`}
      target="_blank"
      rel="noreferrer"
      className="flex items-center gap-1.5 self-start text-[12.5px] font-bold"
    >
      <span className="rounded bg-[#f5c518] px-1.25 py-px text-[10.5px] font-extrabold text-black">IMDb</span>
      {data.rating !== null && (
        <span>{data.rating.toLocaleString(locale, { minimumFractionDigits: 1 })}</span>
      )}
      {data.rating !== null && data.votes !== null && (
        <span className="text-dim text-[11px]">
          ({data.votes.toLocaleString(locale, { notation: 'compact', maximumFractionDigits: 1 })})
        </span>
      )}
    </a>
  )
}
