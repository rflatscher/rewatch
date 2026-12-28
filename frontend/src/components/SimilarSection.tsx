// Recommendations as a grid, folded like the cast: 6 titles, expandable.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useSimilar } from '../api/hooks'
import { Poster } from './Poster'

export default function SimilarSection({ kind, tmdbId }: { kind: 'shows' | 'movies'; tmdbId: number }) {
  const { t } = useTranslation()
  const [expanded, setExpanded] = useState(false)
  const { data: similar = [] } = useSimilar(kind, tmdbId)
  if (similar.length === 0) return null
  const shown = expanded ? similar : similar.slice(0, 6)

  return (
    <div className="px-5 pt-5">
      <div className="mb-2.5 text-[15px] font-extrabold">{t('common.similar')}</div>
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
        {shown.map((s) => (
          <Link key={s.tmdbId} to={`/${s.kind}/${s.tmdbId}`} className="flex min-w-0 flex-col gap-1.25">
            <Poster path={s.posterPath} title={s.title} size="w185" className="aspect-[2/3] w-full rounded-[12px] text-base" />
            <div className="truncate text-[11.5px] leading-tight font-bold">{s.title}</div>
            {s.year && <div className="text-dim -mt-0.5 text-[10.5px]">{s.year}</div>}
          </Link>
        ))}
      </div>
      {similar.length > 6 && (
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          className="text-muted mt-2.5 w-full text-center text-xs font-bold"
        >
          {expanded ? t('show.castLess') : t('show.castMore', { count: similar.length })}
        </button>
      )}
    </div>
  )
}
