// OMDb client, used for one thing: the IMDb rating, which TMDB does not have.
// Optional. Without a key the pages simply link to IMDb without a score.
// Docs: https://www.omdbapi.com
import { getSetting } from './settings.js'

const BASE = 'https://www.omdbapi.com/'
const TIMEOUT_MS = 5_000

export type ImdbRating = { rating: number | null; votes: number | null }

export const omdbConfigured = () => getSetting('OMDB_API_KEY') !== undefined

// OMDb writes "N/A" for a missing value and "1,234,567" for vote counts.
function toNumber(value: string | undefined): number | null {
  const n = Number((value ?? '').replaceAll(',', ''))
  return Number.isFinite(n) && n > 0 ? n : null
}

/**
 * Throws when OMDb gave no usable answer (down, bad key, daily quota spent), so
 * the caller can tell that apart from a title that has no rating.
 */
export async function getImdbRating(imdbId: string): Promise<ImdbRating> {
  const url = new URL(BASE)
  url.searchParams.set('i', imdbId)
  url.searchParams.set('apikey', getSetting('OMDB_API_KEY') ?? '')
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) })
  if (!res.ok) throw new Error(`OMDb ${res.status}`)
  // An unknown title is a 200 with Response "False" and no rating fields.
  const body = (await res.json()) as { imdbRating?: string; imdbVotes?: string }
  return { rating: toNumber(body.imdbRating), votes: toNumber(body.imdbVotes) }
}
