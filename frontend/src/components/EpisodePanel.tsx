// What unfolds under an episode: picture, plot and the user's rating. Fetched on opening only,
// which also keeps the plot out of sight until it is asked for.
import { useTranslation } from 'react-i18next'
import { useEpisode, useTracking } from '../api/hooks'
import type { SeasonScores } from '../api/types'
import { percentLabel, ratingLabel, runtimeLabel, tmdbImage } from '../lib/format'
import ScoreBadge from './ScoreBadge'
import { Spinner, Stars } from './ui'
import WatchedDate from './WatchedDate'

export default function EpisodePanel({
  id,
  rating,
  scores,
  tmdbUrl,
}: {
  id: number
  /** undefined: not aired yet, nothing to rate */
  rating: number | null | undefined
  scores: SeasonScores[number] | undefined
  tmdbUrl: string
}) {
  const { t } = useTranslation()
  const tracking = useTracking()
  const { data, isError } = useEpisode(id)
  if (isError) return <div className="text-dim px-4 pb-3.5 text-[12.5px]">{t('show.episodeError')}</div>
  if (!data) return <Spinner />

  const lastWatched = data.watchedAts.at(-1)
  const still = tmdbImage(data.stillPath, 'w780')
  return (
    <div className="flex flex-col gap-2 px-4 pb-3.5">
      {still && (
        <img src={still} alt="" loading="lazy" className="bg-track aspect-video w-full rounded-[10px] object-cover" />
      )}
      {data.overview ? (
        <div className="text-soft text-[13px] leading-relaxed">{data.overview}</div>
      ) : (
        <div className="text-dim text-[12.5px]">{t('show.episodeNoPlot')}</div>
      )}
      {data.runtime && <div className="text-dim text-[11.5px] font-semibold">{runtimeLabel(data.runtime)}</div>}
      {scores && (
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12.5px] font-bold">
          {scores.imdb && (
            <ScoreBadge
              site="IMDb"
              score={ratingLabel(scores.imdb.rating)}
              href={`https://www.imdb.com/title/${scores.imdb.id}/`}
            />
          )}
          {scores.tmdb !== null && <ScoreBadge site="TMDB" score={percentLabel(scores.tmdb)} href={tmdbUrl} />}
        </div>
      )}
      {rating !== undefined && (
        <Stars
          value={rating}
          onChange={(v) =>
            tracking.mutate(
              v === null
                ? { method: 'delete', path: '/api/ratings', body: { target: 'EPISODE', targetRef: id } }
                : { method: 'put', path: '/api/ratings', body: { target: 'EPISODE', targetRef: id, value: v } },
            )
          }
        />
      )}
      {lastWatched && <WatchedDate kind="episodes" id={id} watchedAt={lastWatched} unknown={data.unknownDates.includes(lastWatched)} />}
    </div>
  )
}
