// Where to watch the title in the account's country, kept to one slim line. One or
// two services are named; more become icons, the user's own first, and unfold into
// a list with the names. TMDB has no deep links into the services, only its own
// offers page.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useMe, useProviders } from '../api/hooks'
import type { WatchProviders } from '../api/types'
import { countryName, tmdbImage } from '../lib/format'
import Placeholder from './Placeholder'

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

// More services than this are shown as icons only, and at most so many of them.
const MAX_NAMED = 2
const MAX_ICONS = 3

function Logo({ provider, label = false }: { provider: Provider; /** Without its name beside it. */ label?: boolean }) {
  const src = tmdbImage(provider.logoPath, 'w92')
  if (!src) return label ? <span className="truncate">{provider.name}</span> : null
  return (
    <img
      src={src}
      alt={label ? provider.name : ''}
      title={label ? provider.name : undefined}
      loading="lazy"
      className="bg-track h-5.5 w-5.5 flex-none rounded-[6px]"
    />
  )
}

// Crediting the source is required by TMDB's terms wherever this data appears.
const CREDIT = 'text-dim flex-none text-[10px] font-semibold'

export default function ProvidersSection({ kind, tmdbId }: { kind: 'shows' | 'movies'; tmdbId: number }) {
  const { t } = useTranslation()
  const { data, isLoading } = useProviders(kind, tmdbId)
  const { data: me } = useMe()
  const [open, setOpen] = useState(false)
  if (isLoading) {
    return (
      <div className="flex items-center gap-1.5 px-5 pt-3.5">
        <Placeholder className="h-5.5 w-5.5 rounded-[6px]" />
        <Placeholder className="h-3.5 w-36 rounded" />
      </div>
    )
  }
  if (!data) return null

  if (!data.region) {
    return (
      <Link to="/profile" className="text-accent px-5 pt-3.5 text-[12.5px] font-bold">
        {t('watch.chooseCountry')}
      </Link>
    )
  }

  const isMine = (p: Provider) => me?.streamingProviders?.includes(p.id) ?? false
  const mineFirst = (providers: Provider[]) => [...providers].sort((a, b) => Number(isMine(b)) - Number(isMine(a)))
  const groups = groupOffers(data.offers).map((g) => ({ ...g, providers: mineFirst(g.providers) }))
  if (groups.length === 0) {
    return (
      <div className="text-dim px-5 pt-3.5 text-[12.5px] font-semibold">
        {t('watch.none', { country: countryName(data.region) })}
      </div>
    )
  }

  const all = mineFirst(groups.flatMap((g) => g.providers))
  if (all.length > MAX_NAMED) {
    return (
      <div className="flex flex-col gap-2.5 px-5 pt-3.5 text-[12.5px] font-bold">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
            className="flex min-h-5.5 min-w-0 flex-1 items-center gap-2 text-left"
          >
            {open ? (
              <span>{t('watch.title')}</span>
            ) : (
              <>
                {all.slice(0, MAX_ICONS).map((p) => (
                  <Logo key={p.id} provider={p} label />
                ))}
                {all.length > MAX_ICONS && (
                  <span className="flex-none">{t('watch.more', { n: all.length - MAX_ICONS })}</span>
                )}
                {groups.length === 1 && (
                  <span className="text-dim truncate font-semibold">· {t(`watch.${groups[0].type}`)}</span>
                )}
              </>
            )}
            <span className="text-dim flex-none text-[13px]">{open ? '▾' : '▸'}</span>
          </button>
          <a href={data.link ?? undefined} target="_blank" rel="noreferrer" className={CREDIT}>
            JustWatch
          </a>
        </div>
        {open &&
          groups.map((group) => (
            <div key={group.type} className="flex flex-col gap-1.75">
              <div className="text-dim text-[11px] font-semibold">{t(`watch.${group.type}`)}</div>
              {group.providers.map((p) => (
                <div key={p.id} className="flex min-w-0 items-center gap-2">
                  <Logo provider={p} />
                  <span className="truncate">{p.name}</span>
                </div>
              ))}
            </div>
          ))}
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
                <Logo provider={p} />
                <span className="truncate">{p.name}</span>
              </span>
            ))}
            <span className="text-dim font-semibold">· {t(`watch.${group.type}`)}</span>
          </div>
        ))}
      </div>
      <span className={CREDIT}>JustWatch</span>
    </a>
  )
}
