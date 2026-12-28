import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { usePerson } from '../api/hooks'
import { Poster } from '../components/Poster'
import { Spinner } from '../components/ui'
import { frDate } from '../lib/format'

// Longer biographies start folded, so the titles stay within reach.
const BIO_FOLD = 400

export default function PersonDetail() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { data: person, isError } = usePerson(Number(useParams().id))
  const [expanded, setExpanded] = useState(false)

  if (!person && !isError) return <Spinner />

  const longBio = (person?.biography?.length ?? 0) > BIO_FOLD

  return (
    <div className="mx-auto flex min-h-full max-w-2xl flex-col pb-8">
      <div className="px-4 pt-3.5">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="bg-track text-text flex h-8.5 w-8.5 items-center justify-center rounded-full text-base"
        >
          ‹
        </button>
      </div>

      {!person ? (
        <div className="text-muted px-5 pt-5 text-sm">{t('person.notFound')}</div>
      ) : (
        <>
          <div className="flex gap-3.5 px-5 pt-3.5">
            <Poster
              path={person.profilePath}
              title={person.name}
              size="w185"
              className="h-36 w-24 flex-none rounded-[14px] text-lg"
            />
            <div className="flex min-w-0 flex-1 flex-col justify-end gap-1 pb-0.5">
              <div className="text-[23px] leading-tight font-extrabold">{person.name}</div>
              <div className="text-muted flex flex-col text-[12.5px] font-semibold">
                {person.birthday && <span>{t('person.born', { date: frDate(person.birthday) })}</span>}
                {person.deathday && <span>{t('person.died', { date: frDate(person.deathday) })}</span>}
                {person.placeOfBirth && <span>{person.placeOfBirth}</span>}
              </div>
              {person.imdbId && (
                <a
                  href={`https://www.imdb.com/name/${person.imdbId}/`}
                  target="_blank"
                  rel="noreferrer"
                  className="self-start rounded bg-[#f5c518] px-1.25 py-px text-[10.5px] font-extrabold text-black"
                >
                  IMDb
                </a>
              )}
            </div>
          </div>

          {person.biography && (
            <div className="px-5 pt-4.5">
              <div className="mb-2 text-[14.5px] font-extrabold">{t('person.biography')}</div>
              <div
                className={`text-soft text-[13.5px] leading-relaxed whitespace-pre-line ${
                  longBio && !expanded ? 'line-clamp-6' : ''
                }`}
              >
                {person.biography}
              </div>
              {longBio && (
                <button
                  type="button"
                  onClick={() => setExpanded(!expanded)}
                  className="text-muted mt-1.5 text-xs font-bold"
                >
                  {t(expanded ? 'person.less' : 'person.more')}
                </button>
              )}
            </div>
          )}

          {person.knownFor.length > 0 && (
            <div className="px-5 pt-5">
              <div className="mb-2.5 text-[15px] font-extrabold">{t('person.knownFor')}</div>
              <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
                {person.knownFor.map((c) => (
                  <Link key={`${c.kind}:${c.tmdbId}`} to={`/${c.kind}/${c.tmdbId}`} className="flex min-w-0 flex-col gap-1.25">
                    <Poster path={c.posterPath} title={c.title} size="w185" className="aspect-[2/3] w-full rounded-[12px] text-base" />
                    <div className="truncate text-[11.5px] leading-tight font-bold">{c.title}</div>
                    <div className="text-dim -mt-0.5 truncate text-[10.5px]">
                      {[c.year, c.character].filter(Boolean).join(' · ')}
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
