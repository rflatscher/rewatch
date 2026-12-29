// IMDb, Rotten Tomatoes and TMDB scores. Without a score (no OMDb key, unrated
// title) IMDb stays a plain link; the others are only shown when they have one.
import { useTranslation } from 'react-i18next'
import { useImdb, useTmdbScore } from '../api/hooks'
import { percentLabel, ratingLabel } from '../lib/format'
import ScoreBadge from './ScoreBadge'

export default function RatingBadges({ kind, tmdbId }: { kind: 'shows' | 'movies'; tmdbId: number }) {
  useTranslation() // the labels follow the language
  const { data } = useImdb(kind, tmdbId)
  const tmdb = useTmdbScore(kind, tmdbId).data?.score
  if (!data?.imdbId && !tmdb) return null

  return (
    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12.5px] font-bold">
      {data?.imdbId && (
        <ScoreBadge
          site="IMDb"
          score={data.rating !== null ? ratingLabel(data.rating) : null}
          href={`https://www.imdb.com/title/${data.imdbId}/`}
        />
      )}
      {data?.imdbId && data.rottenTomatoes !== null && (
        // OMDb has no reliable link to the title's page there, hence the search.
        <ScoreBadge
          site="RT"
          name="Rotten Tomatoes"
          score={percentLabel(data.rottenTomatoes)}
          href={`https://www.rottentomatoes.com/search?search=${encodeURIComponent(data.title ?? '')}`}
        />
      )}
      {tmdb && <ScoreBadge site="TMDB" score={percentLabel(tmdb.percent)} href={tmdb.url} />}
    </div>
  )
}
