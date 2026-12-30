// Streaming offers per title and country, shared by the detail pages and the
// library's filter by streaming service.
import * as tmdb from './tmdb.js'
import { TtlCache } from './ttl-cache.js'

type Kind = 'shows' | 'movies'

// TMDB answers for every country at once, which for a popular title is a lot of
// data. Only the country asked for is kept.
const cache = new TtlCache<tmdb.TmdbOffers>(undefined, 2000)

export async function getOffers(kind: Kind, tmdbId: number, region: string): Promise<tmdb.TmdbOffers> {
  const key = `${region}:${kind}:${tmdbId}`
  const hit = cache.get(key)
  if (hit) return hit
  const offers = (await tmdb.getWatchProviders(kind, tmdbId)).results[region] ?? {}
  cache.set(key, offers)
  return offers
}

/** Those of the services that have the title without paying for it separately. */
const includedIn = (offers: tmdb.TmdbOffers, services: number[]) =>
  services.filter((id) => (['flatrate', 'free', 'ads'] as const).some((type) => offers[type]?.some((p) => p.provider_id === id)))

const PARALLEL = 5

/**
 * Which of the given services include each title; titles on none are left out.
 * So is a title whose lookup fails, reported through `incomplete` rather than
 * failing the list.
 */
export async function findIncluded(titles: { kind: Kind; tmdbId: number }[], region: string, services: number[]) {
  const included: Record<Kind, Record<number, number[]>> = { shows: {}, movies: {} }
  let incomplete = false
  const queue = [...titles]
  const worker = async () => {
    for (let title = queue.shift(); title; title = queue.shift()) {
      try {
        const on = includedIn(await getOffers(title.kind, title.tmdbId, region), services)
        if (on.length > 0) included[title.kind][title.tmdbId] = on
      } catch {
        incomplete = true
      }
    }
  }
  await Promise.all(Array.from({ length: PARALLEL }, worker))
  return { ...included, incomplete }
}
