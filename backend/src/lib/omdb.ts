// OMDb client, used for the scores TMDB does not have: IMDb and Rotten Tomatoes.
// Optional. Without a key the pages simply link to IMDb without a score.
// Docs: https://www.omdbapi.com
import { getSetting } from './settings.js'

const BASE = 'https://www.omdbapi.com/'
const TIMEOUT_MS = 5_000

export type OmdbScores = {
  /** English title, which Rotten Tomatoes is searched by. */
  title: string | null
  rating: number | null
  votes: number | null
  /** Critics' score in percent. Often missing for shows. */
  rottenTomatoes: number | null
}

export const NO_SCORES: OmdbScores = { title: null, rating: null, votes: null, rottenTomatoes: null }

export const omdbConfigured = () => getSetting('OMDB_API_KEY') !== undefined

function lookup(imdbId: string, key: string, params: Record<string, string> = {}) {
  const url = new URL(BASE)
  url.searchParams.set('i', imdbId)
  url.searchParams.set('apikey', key)
  for (const [name, value] of Object.entries(params)) url.searchParams.set(name, value)
  return fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) })
}

// OMDb writes "N/A" for a missing value and "1,234,567" for vote counts.
function toNumber(value: string | undefined): number | null {
  const n = Number((value ?? '').replaceAll(',', ''))
  return Number.isFinite(n) && n > 0 ? n : null
}

/**
 * Throws when OMDb gave no usable answer (down, bad key, daily quota spent), so
 * the caller can tell that apart from a title that has no scores.
 */
export async function getScores(imdbId: string): Promise<OmdbScores> {
  const res = await lookup(imdbId, getSetting('OMDB_API_KEY') ?? '')
  if (!res.ok) throw new Error(`OMDb ${res.status}`)
  // An unknown title is a 200 with Response "False" and no score fields.
  const body = (await res.json()) as {
    Title?: string
    imdbRating?: string
    imdbVotes?: string
    Ratings?: { Source: string; Value: string }[]
  }
  // "87%". Matched rather than run through toNumber(): 0% is a real score.
  const tomatoes = body.Ratings?.find((r) => r.Source === 'Rotten Tomatoes')?.Value.match(/^(\d+)%$/)
  return {
    title: body.Title ?? null,
    rating: toNumber(body.imdbRating),
    votes: toNumber(body.imdbVotes),
    rottenTomatoes: tomatoes ? Number(tomatoes[1]) : null,
  }
}

export type OmdbEpisode = { number: number; airDate: string; imdbId: string; rating: number | null }

/** IMDb scores of a whole season with a single lookup. Throws like getScores(). */
export async function getSeasonScores(showImdbId: string, season: number): Promise<OmdbEpisode[]> {
  const res = await lookup(showImdbId, getSetting('OMDB_API_KEY') ?? '', { Season: String(season) })
  if (!res.ok) throw new Error(`OMDb ${res.status}`)
  // An unknown season is a 200 without episodes.
  const body = (await res.json()) as {
    Episodes?: { Episode: string; Released: string; imdbID: string; imdbRating?: string }[]
  }
  return (body.Episodes ?? []).map((e) => ({
    number: Number(e.Episode),
    airDate: e.Released,
    imdbId: e.imdbID,
    rating: toNumber(e.imdbRating),
  }))
}

/** Whether OMDb accepts the key. Costs one lookup of its daily quota. */
export async function testKey(key: string): Promise<boolean> {
  try {
    return (await lookup('tt0111161', key)).ok
  } catch {
    return false
  }
}
