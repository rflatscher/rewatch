// Where to watch the title in the account's country, kept to one slim line: most
// titles are on a single service. TMDB has no deep links into the services, so
// the line points to its own offers page.
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useProviders } from '../api/hooks'
import type { WatchProviders } from '../api/types'
import { countryName, tmdbImage } from '../lib/format'

type Offer = WatchProviders['offers'][number]
type Provider = Offer['providers'][number]

/**
 * What the line lists: services included in a subscription or free, each once,
 * under the first type it comes with. Paying per title only matters when there
 * is no such service, and then renting and buying are one group.
 */
function groupOffers(offers: Offer[]): { type: string; providers: Provider[] }[] {
  const seen = new Set<number>()
  const unseen = (o: Offer) => o.providers.filter((p) => !seen.has(p.id) && seen.add(p.id))
  const isPaid = (o: Offer) => o.type === 'rent' || o.type === 'buy'

  const included = offers.filter((o) => !isPaid(o))
  if (included.length > 0) {
    return included.map((o) => ({ type: o.type, providers: unseen(o) })).filter((g) => g.providers.length > 0)
  }
  const paid = offers.filter(isPaid).flatMap(unseen)
  return paid.length > 0 ? [{ type: 'paid', providers: paid }] : []
}

export default function ProvidersSection({ kind, tmdbId }: { kind: 'shows' | 'movies'; tmdbId: number }) {
  const { t } = useTranslation()
  const { data } = useProviders(kind, tmdbId)
  if (!data) return null

  if (!data.region) {
    return (
      <Link to="/profile" className="text-accent px-5 pt-3.5 text-[12.5px] font-bold">
        {t('watch.chooseCountry')}
      </Link>
    )
  }

  const groups = groupOffers(data.offers)
  if (groups.length === 0) {
    return (
      <div className="text-dim px-5 pt-3.5 text-[12.5px] font-semibold">
        {t('watch.none', { country: countryName(data.region) })}
      </div>
    )
  }

  return (
    <a
      href={data.link ?? undefined}
      target="_blank"
      rel="noreferrer"
      title={t('watch.title')}
      className="flex items-center justify-between gap-3 px-5 pt-3.5 text-[12.5px] font-bold"
    >
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1.5">
        {groups.map((group) => (
          <div key={group.type} className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1.5">
            {group.providers.map((p) => (
              <span key={p.id} className="flex min-w-0 items-center gap-1.5">
                {p.logoPath && (
                  <img
                    src={tmdbImage(p.logoPath, 'w92') ?? undefined}
                    alt=""
                    loading="lazy"
                    className="bg-track h-5.5 w-5.5 flex-none rounded-[6px]"
                  />
                )}
                <span className="truncate">{p.name}</span>
              </span>
            ))}
            <span className="text-dim font-semibold">· {t(`watch.${group.type}`)}</span>
          </div>
        ))}
      </div>
      {/* Crediting the source is required by TMDB's terms wherever this data appears. */}
      <span className="text-dim flex-none text-[10px] font-semibold">JustWatch</span>
    </a>
  )
}
