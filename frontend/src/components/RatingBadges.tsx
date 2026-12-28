// IMDb, Rotten Tomatoes and TMDB scores. Without a score (no OMDb key, unrated
// title) IMDb stays a plain link; the others are only shown when they have one.
import { useTranslation } from 'react-i18next'
import { useImdb, useTmdbScore } from '../api/hooks'
import { INTL_LOCALE, toLang } from '../i18n'

export default function RatingBadges({ kind, tmdbId }: { kind: 'shows' | 'movies'; tmdbId: number }) {
  const { i18n } = useTranslation()
  const { data } = useImdb(kind, tmdbId)
  const tmdb = useTmdbScore(kind, tmdbId).data?.score
  if (!data?.imdbId && !tmdb) return null

  const locale = INTL_LOCALE[toLang(i18n.language)]
  const percent = (value: number) => (value / 100).toLocaleString(locale, { style: 'percent' })
  return (
    <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[12.5px] font-bold">
      {data?.imdbId && (
        <a
          href={`https://www.imdb.com/title/${data.imdbId}/`}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-1.5"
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
      )}
      {data?.imdbId && data.rottenTomatoes !== null && (
        // OMDb has no reliable link to the title's page there, hence the search.
        <a
          href={`https://www.rottentomatoes.com/search?search=${encodeURIComponent(data.title ?? '')}`}
          target="_blank"
          rel="noreferrer"
          title="Rotten Tomatoes"
          aria-label={`Rotten Tomatoes ${data.rottenTomatoes}%`}
          className="flex items-center gap-1.5"
        >
          <span className="rounded bg-[#d92b0b] px-1.25 py-px text-[10.5px] font-extrabold text-white">RT</span>
          <span>{percent(data.rottenTomatoes)}</span>
        </a>
      )}
      {tmdb && (
        <a href={tmdb.url} target="_blank" rel="noreferrer" className="flex items-center gap-1.5">
          <span className="rounded bg-[#01b4e4] px-1.25 py-px text-[10.5px] font-extrabold text-black">TMDB</span>
          <span>{percent(tmdb.percent)}</span>
        </a>
      )}
    </div>
  )
}
