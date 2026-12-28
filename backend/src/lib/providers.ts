// Streaming offers per title and country, shared by the detail pages and the
// "on my services" filter.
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

/** Whether one of the services has the title without paying for it separately. */
const isIncluded = (offers: tmdb.TmdbOffers, services: Set<number>) =>
  (['flatrate', 'free', 'ads'] as const).some((type) => offers[type]?.some((p) => services.has(p.provider_id)))

const PARALLEL = 5

/**
 * The titles that are included in the given services. A title whose lookup fails
 * is left out and reported through `incomplete`, rather than failing the list.
 */
export async function filterIncluded<T extends { kind: Kind; tmdbId: number }>(titles: T[], region: string, services: number[]) {
  const mine = new Set(services)
  const included: T[] = []
  let incomplete = false
  const queue = [...titles]
  const worker = async () => {
    for (let title = queue.shift(); title; title = queue.shift()) {
      try {
        if (isIncluded(await getOffers(title.kind, title.tmdbId, region), mine)) included.push(title)
      } catch {
        incomplete = true
      }
    }
  }
  await Promise.all(Array.from({ length: PARALLEL }, worker))
  return { included, incomplete }
}
