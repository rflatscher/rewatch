import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { prisma } from '../lib/prisma.js'
import * as tmdb from '../lib/tmdb.js'
import { getMovieCached, getShowCached, localizeEpisodes, localizeMovies, localizeShows } from '../lib/catalog.js'
import { LANG_TO_TMDB, toLang } from '../lib/langs.js'
import { getScores, getSeasonScores, NO_SCORES, omdbConfigured, type OmdbScores } from '../lib/omdb.js'
import { getOffers } from '../lib/providers.js'
import { TtlCache } from '../lib/ttl-cache.js'

const idParam = z.object({ id: z.coerce.number().int().positive() })

const seasonParam = idParam.extend({ season: z.coerce.number().int().min(0) })

// `incomplete`: OMDb did not answer, so asking again may bring more.
type EpisodeScores = {
  [episode: number]: { imdb: { id: string; rating: number } | null; tmdb: number | null }
  incomplete?: true
}

// IMDb and TMDB do not always number a season alike, and another episode's score
// is worse than none. Two days leave room for time zones.
const sameAirDate = (a: string | null, b: string) =>
  Math.abs(Date.parse(a ?? '') - Date.parse(b)) <= 2 * 24 * 60 * 60 * 1000

// TMDB genres "News" and "Talk": guest appearances, which would otherwise crowd
// out the roles an actor is actually known for.
const GUEST_GENRES = [10763, 10767]
const KNOWN_FOR_MAX = 24

/** An actor's best-known titles. Vote count stands in for how known a title is. */
function knownFor(credits: tmdb.TmdbPerson['combined_credits']['cast']) {
  const byTitle = new Map<string, (typeof credits)[number]>()
  for (const c of credits) {
    if (c.genre_ids?.some((g) => GUEST_GENRES.includes(g))) continue
    // One credit per character: the same title can come back several times.
    const key = `${c.media_type}:${c.id}`
    if (!byTitle.has(key)) byTitle.set(key, c)
  }
  return [...byTitle.values()]
    .sort((a, b) => (b.vote_count ?? 0) - (a.vote_count ?? 0))
    .slice(0, KNOWN_FOR_MAX)
    .map((c) => ({
      tmdbId: c.id,
      kind: c.media_type === 'tv' ? 'show' : 'movie',
      title: (c.media_type === 'tv' ? c.name : c.title) ?? '',
      character: c.character || null,
      posterPath: c.poster_path,
      year: (c.first_air_date || c.release_date || '').slice(0, 4) || null,
    }))
}

export default async function catalogRoutes(app: FastifyInstance) {
  // Unified show + movie search (TMDB proxy, no caching: results are volatile).
  app.get('/api/search', { preHandler: app.requireAuth }, async (request, reply) => {
    const query = z.object({ q: z.string().min(1).max(200) }).safeParse(request.query)
    if (!query.success) return reply.code(400).send({ error: 'invalid_query' })

    const { results } = await tmdb.searchMulti(query.data.q, LANG_TO_TMDB[toLang(request.user!.language)])
    return results
      .filter((r) => r.media_type === 'tv' || r.media_type === 'movie')
      .map((r) => ({
        tmdbId: r.id,
        kind: r.media_type === 'tv' ? 'show' : 'movie',
        title: r.media_type === 'tv' ? r.name : r.title,
        posterPath: r.poster_path,
        // TMDB sometimes returns an empty date ("") — hence `||`, not `??`.
        year: (r.first_air_date || r.release_date || '').slice(0, 4) || null,
      }))
  })

  app.get('/api/shows/:id', { preHandler: app.requireAuth }, async (request, reply) => {
    const params = idParam.safeParse(request.params)
    if (!params.success) return reply.code(400).send({ error: 'invalid_id' })
    const lang = request.user!.language
    const show = await getShowCached(params.data.id)
    const [localized] = await localizeShows([show], lang)
    return { ...localized, episodes: await localizeEpisodes(show.episodes, lang) }
  })

  app.get('/api/movies/:id', { preHandler: app.requireAuth }, async (request, reply) => {
    const params = idParam.safeParse(request.params)
    if (!params.success) return reply.code(400).send({ error: 'invalid_id' })
    const [localized] = await localizeMovies([await getMovieCached(params.data.id)], request.user!.language)
    return localized
  })

  // Extras of the detail pages, fetched on demand and only cached in-process.
  const castCache = new TtlCache<unknown>()
  const imdbCache = new TtlCache<{ imdbId: string | null } & OmdbScores>()

  for (const kind of ['shows', 'movies'] as const) {
    // Cast (top billing, with photos).
    app.get(`/api/${kind}/:id/cast`, { preHandler: app.requireAuth }, async (request, reply) => {
      const params = idParam.safeParse(request.params)
      if (!params.success) return reply.code(400).send({ error: 'invalid_id' })
      const key = `${kind}:${params.data.id}`
      const hit = castCache.get(key)
      if (hit) return { cast: hit }

      const credits =
        kind === 'shows'
          ? await tmdb.getShowCredits(params.data.id)
          : await tmdb.getMovieCredits(params.data.id)
      const cast = (credits.cast ?? [])
        .slice(0, 12)
        .map((c) => ({
          id: c.id,
          name: c.name,
          character: c.character ?? c.roles?.[0]?.character ?? null,
          profilePath: c.profile_path,
        }))

      castCache.set(key, cast)
      return { cast }
    })

    // Where to stream, in the country set on the account.
    app.get(`/api/${kind}/:id/providers`, { preHandler: app.requireAuth }, async (request, reply) => {
      const params = idParam.safeParse(request.params)
      if (!params.success) return reply.code(400).send({ error: 'invalid_id' })
      const { region } = request.user!
      if (!region) return { region: null, link: null, offers: [] }

      const local = await getOffers(kind, params.data.id, region)
      return {
        region,
        link: local.link ?? null,
        offers: tmdb.OFFER_KINDS.map((type) => ({
          type,
          providers: (local[type] ?? []).map((p) => ({
            id: p.provider_id,
            name: p.provider_name,
            logoPath: p.logo_path,
          })),
        })).filter((o) => o.providers.length > 0),
      }
    })

    // IMDb link and, when an OMDb key is configured, the IMDb and Rotten Tomatoes scores.
    app.get(`/api/${kind}/:id/imdb`, { preHandler: app.requireAuth }, async (request, reply) => {
      const params = idParam.safeParse(request.params)
      if (!params.success) return reply.code(400).send({ error: 'invalid_id' })
      const key = `${kind}:${params.data.id}`
      const hit = imdbCache.get(key)
      if (hit) return hit

      const ids =
        kind === 'shows'
          ? await tmdb.getShowExternalIds(params.data.id)
          : await tmdb.getMovieExternalIds(params.data.id)
      const imdbId = ids.imdb_id || null
      const unrated = { imdbId, ...NO_SCORES }
      // Neither this nor a failure is cached: a key added or fixed in the admin
      // console has to show its effect right away.
      if (!imdbId || !omdbConfigured()) return unrated
      try {
        const answer = { imdbId, ...(await getScores(imdbId)) }
        imdbCache.set(key, answer)
        return answer
      } catch (err) {
        request.log.warn({ imdbId, reason: (err as Error).message }, 'OMDb scores unavailable')
        return { ...unrated, incomplete: true }
      }
    })
  }

  // TMDB's user score. A request of its own, so that it does not wait for or
  // fail with the OMDb scores.
  const tmdbScoreCache = new TtlCache<{ score: { url: string; percent: number } | null }>()
  for (const kind of ['shows', 'movies'] as const) {
    app.get(`/api/${kind}/:id/tmdb-score`, { preHandler: app.requireAuth }, async (request, reply) => {
      const params = idParam.safeParse(request.params)
      if (!params.success) return reply.code(400).send({ error: 'invalid_id' })
      const key = `${kind}:${params.data.id}`
      const hit = tmdbScoreCache.get(key)
      if (hit) return hit
      const answer = { score: await tmdb.getScore(kind, params.data.id) }
      tmdbScoreCache.set(key, answer)
      return answer
    })
  }

  // IMDb and TMDB scores of a season's episodes, by episode number.
  const seasonScoresCache = new TtlCache<EpisodeScores>()
  app.get('/api/shows/:id/seasons/:season/scores', { preHandler: app.requireAuth }, async (request, reply) => {
    const params = seasonParam.safeParse(request.params)
    if (!params.success) return reply.code(400).send({ error: 'invalid_id' })
    const { id, season } = params.data
    const key = `${id}:${season}`
    const hit = seasonScoresCache.get(key)
    if (hit) return hit

    const [{ episodes }, { imdb_id: imdbId }] = await Promise.all([tmdb.getSeason(id, season), tmdb.getShowExternalIds(id)])
    // As for the titles, an answer without OMDb is not cached.
    let failed = false
    let onImdb: Awaited<ReturnType<typeof getSeasonScores>> = []
    if (imdbId && omdbConfigured()) {
      try {
        onImdb = await getSeasonScores(imdbId, season)
      } catch (err) {
        failed = true
        request.log.warn({ imdbId, season, reason: (err as Error).message }, 'OMDb scores unavailable')
      }
    }
    const scores: EpisodeScores = {}
    for (const e of episodes) {
      const match = onImdb.find((o) => o.number === e.episode_number && sameAirDate(e.air_date, o.airDate))
      const imdb = match?.rating ? { id: match.imdbId, rating: match.rating } : null
      const tmdbScore = e.vote_average && e.vote_count ? Math.round(e.vote_average * 10) : null
      if (imdb || tmdbScore) scores[e.episode_number] = { imdb, tmdb: tmdbScore }
    }
    if (omdbConfigured() && !failed) seasonScoresCache.set(key, scores)
    return failed ? { ...scores, incomplete: true } : scores
  })

  // What to watch next, by TMDB's recommendations.
  const similarCache = new TtlCache<unknown>()
  for (const kind of ['shows', 'movies'] as const) {
    app.get(`/api/${kind}/:id/similar`, { preHandler: app.requireAuth }, async (request, reply) => {
      const params = idParam.safeParse(request.params)
      if (!params.success) return reply.code(400).send({ error: 'invalid_id' })
      const lang = toLang(request.user!.language)
      const key = `${lang}:${kind}:${params.data.id}`
      const hit = similarCache.get(key)
      if (hit) return hit
      const { results } = await tmdb.getRecommendations(kind, params.data.id, LANG_TO_TMDB[lang])
      const similar = results.slice(0, 12).map((r) => ({
        tmdbId: r.id,
        kind: kind === 'shows' ? 'show' : 'movie',
        title: (kind === 'shows' ? r.name : r.title) ?? '',
        posterPath: r.poster_path,
        year: (r.first_air_date || r.release_date || '').slice(0, 4) || null,
      }))
      similarCache.set(key, similar)
      return similar
    })
  }

  // Plot and picture of one episode, only fetched when somebody opens it, plus
  // when this user watched it.
  const episodeCache = new TtlCache<{ overview: string | null; stillPath: string | null }>()
  app.get('/api/episodes/:id', { preHandler: app.requireAuth }, async (request, reply) => {
    const params = idParam.safeParse(request.params)
    if (!params.success) return reply.code(400).send({ error: 'invalid_id' })
    const episode = await prisma.episode.findUnique({ where: { id: params.data.id } })
    if (!episode) return reply.code(404).send({ error: 'not_found' })

    const lang = toLang(request.user!.language)
    const key = `${lang}:${episode.id}`
    let details = episodeCache.get(key)
    if (!details) {
      const fetchIn = (l: typeof lang) =>
        tmdb.getEpisode(episode.showTmdbId, episode.season, episode.number, LANG_TO_TMDB[l])
      const localized = await fetchIn(lang)
      // "" means untranslated: better the English plot than none.
      const overview = localized.overview || (lang === 'en' ? '' : (await fetchIn('en')).overview) || null
      details = { overview, stillPath: localized.still_path }
      episodeCache.set(key, details)
    }

    const events = await prisma.watchEvent.findMany({
      where: { userId: request.user!.id, episodeId: episode.id },
      orderBy: { watchedAt: 'asc' },
      select: { watchedAt: true, dateUnknown: true },
    })
    return {
      ...details,
      runtime: episode.runtime,
      watchedAts: events.map((e) => e.watchedAt),
      unknownDates: events.filter((e) => e.dateUnknown).map((e) => e.watchedAt),
    }
  })

  const regionsCache = new TtlCache<string[]>()
  app.get('/api/watch-regions', { preHandler: app.requireAuth }, async () => {
    let regions = regionsCache.get('all')
    if (!regions) {
      regions = (await tmdb.getWatchRegions()).results.map((r) => r.iso_3166_1)
      regionsCache.set('all', regions)
    }
    return regions
  })

  // Services to choose from in the account's country, best-known first.
  const servicesCache = new TtlCache<{ id: number; name: string; logoPath: string | null }[]>()
  app.get('/api/watch-providers', { preHandler: app.requireAuth }, async (request) => {
    const { region } = request.user!
    if (!region) return []
    let services = servicesCache.get(region)
    if (!services) {
      const lists = await Promise.all([tmdb.getServices('shows', region), tmdb.getServices('movies', region)])
      const byId = new Map<number, tmdb.TmdbService>()
      for (const p of lists.flatMap((l) => l.results)) {
        const known = byId.get(p.provider_id)
        if (!known || p.display_priority < known.display_priority) byId.set(p.provider_id, p)
      }
      services = [...byId.values()]
        .sort((a, b) => a.display_priority - b.display_priority)
        .map((p) => ({ id: p.provider_id, name: p.provider_name, logoPath: p.logo_path }))
      servicesCache.set(region, services)
    }
    return services
  })

  const personCache = new TtlCache<unknown>()
  app.get('/api/people/:id', { preHandler: app.requireAuth }, async (request, reply) => {
    const params = idParam.safeParse(request.params)
    if (!params.success) return reply.code(400).send({ error: 'invalid_id' })
    const lang = toLang(request.user!.language)
    const key = `${lang}:${params.data.id}`
    const hit = personCache.get(key)
    if (hit) return hit

    let person: tmdb.TmdbPerson
    try {
      person = await tmdb.getPerson(params.data.id, LANG_TO_TMDB[lang])
    } catch (err) {
      if (err instanceof tmdb.TmdbError && err.status === 404) return reply.code(404).send({ error: 'not_found' })
      throw err
    }
    // Most biographies only exist in English, and TMDB sends "" for the rest.
    const biography =
      person.biography ||
      (lang === 'en' ? '' : (await tmdb.getPerson(params.data.id, LANG_TO_TMDB.en)).biography) ||
      null

    const answer = {
      id: person.id,
      name: person.name,
      profilePath: person.profile_path,
      biography,
      birthday: person.birthday || null,
      deathday: person.deathday || null,
      placeOfBirth: person.place_of_birth || null,
      imdbId: person.external_ids.imdb_id || null,
      knownFor: knownFor(person.combined_credits.cast),
    }
    personCache.set(key, answer)
    return answer
  })
}
