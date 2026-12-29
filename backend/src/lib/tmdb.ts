// Minimal TMDB client — the key never leaves the server.
// Docs: https://developer.themoviedb.org/reference

import { getSetting } from './settings.js'

const BASE = 'https://api.themoviedb.org/3'
const TIMEOUT_MS = 10_000
// Instance default (base cache rows); per-call override for translations.
export const defaultLanguage = () => getSetting('TMDB_LANGUAGE') ?? 'en-US'

export class TmdbError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}

async function tmdb<T>(path: string, params: Record<string, string> = {}, language?: string): Promise<T> {
  language ??= defaultLanguage()
  const token = getSetting('TMDB_API_TOKEN')
  if (!token) throw new Error('TMDB API key is not configured (admin settings or TMDB_API_TOKEN env)')

  const url = new URL(BASE + path)
  url.searchParams.set('language', language)
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v)

  // v4 token (JWT) → Bearer header; v3 key (32 hex chars) → api_key query param.
  const headers: Record<string, string> = {}
  if (token.includes('.')) headers.Authorization = `Bearer ${token}`
  else url.searchParams.set('api_key', token)

  const res = await fetch(url, { headers, signal: AbortSignal.timeout(TIMEOUT_MS) })
  if (!res.ok) throw new TmdbError(res.status, `TMDB ${res.status} on ${path}`)
  return res.json() as Promise<T>
}

// ————— Types (only the fields we use) —————

export type TmdbShow = {
  id: number
  name: string
  poster_path: string | null
  backdrop_path: string | null
  overview: string
  genres: { id: number; name: string }[]
  status: string
  first_air_date: string | null
  episode_run_time: number[]
  origin_country: string[] // ISO 3166-1 alpha-2; first entry is the primary one
  networks: { name: string }[]
  seasons: { season_number: number; episode_count: number }[]
}

export type TmdbSeason = {
  season_number: number
  episodes: {
    id: number
    season_number: number
    episode_number: number
    name: string
    air_date: string | null
    runtime: number | null
    vote_average?: number
    vote_count?: number
  }[]
}

export type TmdbMovie = {
  id: number
  title: string
  original_title?: string
  poster_path: string | null
  backdrop_path: string | null
  overview: string
  genres: { id: number; name: string }[]
  release_date: string | null
  runtime: number | null
}

export type TmdbSearchResult = {
  id: number
  media_type: 'tv' | 'movie' | 'person'
  name?: string
  title?: string
  poster_path: string | null
  first_air_date?: string
  release_date?: string
  overview?: string
}

// ————— API —————

export const getShow = (tmdbId: number, language?: string) => tmdb<TmdbShow>(`/tv/${tmdbId}`, {}, language)

export const getSeason = (showTmdbId: number, seasonNumber: number, language?: string) =>
  tmdb<TmdbSeason>(`/tv/${showTmdbId}/season/${seasonNumber}`, {}, language)

export const getEpisode = (showTmdbId: number, season: number, number: number, language?: string) =>
  tmdb<{ overview?: string; still_path: string | null; runtime: number | null }>(
    `/tv/${showTmdbId}/season/${season}/episode/${number}`,
    {},
    language,
  )

export const getMovie = (tmdbId: number, language?: string) => tmdb<TmdbMovie>(`/movie/${tmdbId}`, {}, language)

/** TMDB users' average as the percentage TMDB itself shows. Null when unrated. */
export async function getScore(kind: 'shows' | 'movies', tmdbId: number): Promise<{ url: string; percent: number } | null> {
  const path = `/${kind === 'shows' ? 'tv' : 'movie'}/${tmdbId}`
  const { vote_average, vote_count } = await tmdb<{ vote_average?: number; vote_count?: number }>(path)
  if (!vote_average || !vote_count) return null
  return { url: `https://www.themoviedb.org${path}`, percent: Math.round(vote_average * 10) }
}

export type TmdbCastMember = {
  id: number
  name: string
  profile_path: string | null
  character?: string
  roles?: { character: string; episode_count: number }[]
  order?: number
}

// aggregate_credits for TV: covers every season, not just the current one.
export const getShowCredits = (tmdbId: number, language?: string) =>
  tmdb<{ cast: TmdbCastMember[] }>(`/tv/${tmdbId}/aggregate_credits`, {}, language)
export const getMovieCredits = (tmdbId: number, language?: string) =>
  tmdb<{ cast: TmdbCastMember[] }>(`/movie/${tmdbId}/credits`, {}, language)

export const getRecommendations = (kind: 'shows' | 'movies', tmdbId: number, language?: string) =>
  tmdb<{ results: Omit<TmdbSearchResult, 'media_type'>[] }>(
    `/${kind === 'shows' ? 'tv' : 'movie'}/${tmdbId}/recommendations`,
    {},
    language,
  )

export type TmdbPerson = {
  id: number
  name: string
  profile_path: string | null
  biography: string
  birthday: string | null
  deathday: string | null
  place_of_birth: string | null
  external_ids: { imdb_id: string | null }
  combined_credits: {
    cast: {
      id: number
      media_type: 'tv' | 'movie'
      title?: string
      name?: string
      character?: string
      poster_path: string | null
      release_date?: string
      first_air_date?: string
      genre_ids?: number[]
      vote_count?: number
    }[]
  }
}

export const getPerson = (id: number, language?: string) =>
  tmdb<TmdbPerson>(`/person/${id}`, { append_to_response: 'combined_credits,external_ids' }, language)

export type TmdbProvider = { provider_id: number; provider_name: string; logo_path: string | null }

export const OFFER_KINDS = ['flatrate', 'free', 'ads', 'rent', 'buy'] as const
export type TmdbOffers = { link?: string } & Partial<Record<(typeof OFFER_KINDS)[number], TmdbProvider[]>>

// Streaming offers, keyed by country. The data is JustWatch's, and TMDB's terms
// require crediting them wherever it is shown.
export const getWatchProviders = (kind: 'shows' | 'movies', tmdbId: number) =>
  tmdb<{ results: Record<string, TmdbOffers> }>(`/${kind === 'shows' ? 'tv' : 'movie'}/${tmdbId}/watch/providers`)

export type TmdbService = TmdbProvider & { display_priority: number }

/** Every service with offers in a country, for shows or for movies. */
export const getServices = (kind: 'shows' | 'movies', region: string) =>
  tmdb<{ results: TmdbService[] }>(`/watch/providers/${kind === 'shows' ? 'tv' : 'movie'}`, { watch_region: region })

/** Countries JustWatch covers. */
export const getWatchRegions = () => tmdb<{ results: { iso_3166_1: string }[] }>('/watch/providers/regions')

export const searchMulti = (query: string, language?: string) =>
  tmdb<{ results: TmdbSearchResult[] }>('/search/multi', { query, include_adult: 'false' }, language)

export const searchMovie = (query: string) =>
  tmdb<{ results: TmdbMovie[] }>('/search/movie', { query, include_adult: 'false' })

export const searchTv = (query: string) =>
  tmdb<{ results: { id: number; name: string; original_name?: string }[] }>('/search/tv', {
    query,
    include_adult: 'false',
  })

/**
 * The show's IDs in the other databases. TVmaze can only be looked up by TheTVDB
 * or IMDb id — it does not index TMDB — so this is the bridge between them.
 */
export const getShowExternalIds = (tmdbId: number) =>
  tmdb<{ imdb_id: string | null; tvdb_id: number | null }>(`/tv/${tmdbId}/external_ids`)

export const getMovieExternalIds = (tmdbId: number) =>
  tmdb<{ imdb_id: string | null }>(`/movie/${tmdbId}/external_ids`)

/** Resolves a TheTVDB ID (TV Time export) to its TMDB entry. Null if unknown. */
export async function findShowByTvdbId(tvdbId: number): Promise<{ id: number; name: string } | null> {
  const res = await tmdb<{ tv_results: { id: number; name: string }[] }>(`/find/${tvdbId}`, {
    external_source: 'tvdb_id',
  })
  return res.tv_results[0] ?? null
}
