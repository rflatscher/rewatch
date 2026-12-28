// Where to stream, rent or buy the title in the account's country. TMDB has no
// deep links into the services, so everything points to its own offers page.
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useProviders } from '../api/hooks'
import { countryName, tmdbImage } from '../lib/format'

export default function ProvidersSection({ kind, tmdbId }: { kind: 'shows' | 'movies'; tmdbId: number }) {
  const { t } = useTranslation()
  const { data } = useProviders(kind, tmdbId)
  if (!data) return null

  return (
    <div className="px-5 pt-5">
      <div className="mb-2.5 text-[15px] font-extrabold">{t('watch.title')}</div>
      {!data.region ? (
        <Link to="/profile" className="text-accent text-[13px] font-bold">
          {t('watch.chooseCountry')}
        </Link>
      ) : data.offers.length === 0 ? (
        <div className="text-muted text-[13px]">{t('watch.none', { country: countryName(data.region) })}</div>
      ) : (
        <a href={data.link ?? undefined} target="_blank" rel="noreferrer" className="flex flex-wrap gap-x-5 gap-y-3">
          {data.offers.map((offer) => (
            <div key={offer.type} className="flex flex-col gap-1.25">
              <div className="text-dim text-[11px] font-bold">{t(`watch.${offer.type}`)}</div>
              <div className="flex flex-wrap gap-1.5">
                {offer.providers.map((p) => (
                  <img
                    key={p.id}
                    src={tmdbImage(p.logoPath, 'w92') ?? undefined}
                    alt={p.name}
                    title={p.name}
                    loading="lazy"
                    className="bg-track h-9 w-9 rounded-[9px] text-[8px]"
                  />
                ))}
              </div>
            </div>
          ))}
        </a>
      )}
      {/* Required by TMDB's terms wherever this data appears. */}
      {data.offers.length > 0 && <div className="text-dim mt-2 text-[10.5px]">{t('watch.source')}</div>}
    </div>
  )
}
