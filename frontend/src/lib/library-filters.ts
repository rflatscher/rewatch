// State of the filters shared by "up next" and the library; see LibraryFilters.tsx.
import { useTranslation } from 'react-i18next'
import { useLibraryOffers, useMe } from '../api/hooks'
import { useSessionState } from './session-state'

export type Kind = 'shows' | 'movies'
type Title = { tmdbId: number; genres: string[] }
export type ShowSort = 'recent' | 'fewest' | 'most'
export type FilterChoice = { service: string; genre: string; sort: ShowSort }

export const ALL = ''
export const MINE = 'mine'

/**
 * Orders two counts of episodes left. Shows with nothing left to watch go last
 * either way: whoever sorts by this is looking for something to watch.
 */
export function compareEpisodesLeft(a: number, b: number, sort: 'fewest' | 'most') {
  if (a === 0 || b === 0) return Number(a === 0) - Number(b === 0)
  return sort === 'fewest' ? a - b : b - a
}

/**
 * State of the filters of one screen. `titles` is everything the current view
 * holds before filtering; it decides which genres are offered. A stored choice
 * that is not on offer counts as "all", so nothing is hidden by a filter the
 * dialog does not show.
 */
export function useLibraryFilters(screen: string, titles: Record<Kind, Title[]>) {
  const { i18n } = useTranslation()
  const { data: me } = useMe()
  const [storedService, setService] = useSessionState<string>(`${screen}-service`, ALL)
  // TMDB has different genres for shows and for movies.
  const [showGenre, setShowGenre] = useSessionState<string>(`${screen}-genre-shows`, ALL)
  const [movieGenre, setMovieGenre] = useSessionState<string>(`${screen}-genre-movies`, ALL)
  const [sort, setSort] = useSessionState<ShowSort>(`${screen}-sort`, 'recent')

  const mine = me?.region ? me.streamingProviders : []
  const service = (storedService === MINE && mine.length > 0) || mine.includes(Number(storedService)) ? storedService : ALL
  const offers = useLibraryOffers(service !== ALL)

  const genresOf = (kind: Kind) =>
    [...new Set(titles[kind].flatMap((x) => x.genres))].sort((a, b) => a.localeCompare(b, i18n.language))
  const genres = { shows: genresOf('shows'), movies: genresOf('movies') }
  const genre = {
    shows: genres.shows.includes(showGenre) ? showGenre : ALL,
    movies: genres.movies.includes(movieGenre) ? movieGenre : ALL,
  }

  const matches = (kind: Kind, title: Title) => {
    if (genre[kind] !== ALL && !title.genres.includes(genre[kind])) return false
    if (service === ALL) return true
    const on = offers.data?.[kind][title.tmdbId]
    return !!on && (service === MINE || on.includes(Number(service)))
  }

  /** What the dialog was set to. The genre is that of the kind on screen. */
  const apply = (kind: Kind, choice: FilterChoice) => {
    setService(choice.service)
    ;(kind === 'shows' ? setShowGenre : setMovieGenre)(choice.genre)
    setSort(choice.sort)
  }

  const clear = () => {
    setService(ALL)
    setShowGenre(ALL)
    setMovieGenre(ALL)
    setSort('recent')
  }

  /** Whether anything applies to the list on screen, not just to the other tab. */
  const isActive = (kind: Kind, sortable: boolean) =>
    service !== ALL || genre[kind] !== ALL || (sortable && sort !== 'recent')

  return {
    matches,
    apply,
    clear,
    isActive,
    mine,
    region: me?.region ?? null,
    service,
    genres,
    genre,
    sort,
    /** The list is empty only because the services are still being looked up. */
    loading: service !== ALL && offers.isLoading,
    incomplete: service !== ALL && (offers.isError || !!offers.data?.incomplete),
  }
}
