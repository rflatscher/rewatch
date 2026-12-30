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
 * State of the filters of one screen. Shows and movies each have their own.
 * `titles` is everything the current view holds before filtering; it decides
 * which genres are offered. A stored choice that is not on offer counts as
 * "all", so nothing is hidden by a filter the dialog does not show.
 */
export function useLibraryFilters(screen: string, titles: Record<Kind, Title[]>) {
  const { i18n } = useTranslation()
  const { data: me } = useMe()
  const [showService, setShowService] = useSessionState<string>(`${screen}-service-shows`, ALL)
  const [movieService, setMovieService] = useSessionState<string>(`${screen}-service-movies`, ALL)
  const [showGenre, setShowGenre] = useSessionState<string>(`${screen}-genre-shows`, ALL)
  const [movieGenre, setMovieGenre] = useSessionState<string>(`${screen}-genre-movies`, ALL)
  const [sort, setSort] = useSessionState<ShowSort>(`${screen}-sort`, 'recent')

  const mine = me?.region ? me.streamingProviders : []
  const offered = (stored: string) =>
    (stored === MINE && mine.length > 0) || mine.includes(Number(stored)) ? stored : ALL
  const service = { shows: offered(showService), movies: offered(movieService) }
  const offers = useLibraryOffers(service.shows !== ALL || service.movies !== ALL)

  const genresOf = (kind: Kind) =>
    [...new Set(titles[kind].flatMap((x) => x.genres))].sort((a, b) => a.localeCompare(b, i18n.language))
  const genres = { shows: genresOf('shows'), movies: genresOf('movies') }
  const genre = {
    shows: genres.shows.includes(showGenre) ? showGenre : ALL,
    movies: genres.movies.includes(movieGenre) ? movieGenre : ALL,
  }

  const matches = (kind: Kind, title: Title) => {
    if (genre[kind] !== ALL && !title.genres.includes(genre[kind])) return false
    if (service[kind] === ALL) return true
    const on = offers.data?.[kind][title.tmdbId]
    return !!on && (service[kind] === MINE || on.includes(Number(service[kind])))
  }

  /** Sets the filters of one kind. Only shows have a sort. */
  const apply = (kind: Kind, choice: FilterChoice) => {
    if (kind === 'shows') {
      setShowService(choice.service)
      setShowGenre(choice.genre)
      setSort(choice.sort)
    } else {
      setMovieService(choice.service)
      setMovieGenre(choice.genre)
    }
  }

  const clear = (kind: Kind) => apply(kind, { service: ALL, genre: ALL, sort: 'recent' })

  const isActive = (kind: Kind, sortable: boolean) =>
    service[kind] !== ALL || genre[kind] !== ALL || (sortable && sort !== 'recent')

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
    loading: (kind: Kind) => service[kind] !== ALL && offers.isLoading,
    incomplete: (kind: Kind) => service[kind] !== ALL && (offers.isError || !!offers.data?.incomplete),
  }
}
