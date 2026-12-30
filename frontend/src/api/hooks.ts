import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, ApiError } from './client'
import type {
  AdminOverview,
  AdminSetting,
  AdminUsersPage,
  AdminUsersQuery,
  CalendarEpisode,
  EpisodeDetails,
  ImdbInfo,
  ImportJob,
  LibraryOffers,
  LibraryShow,
  Movie,
  MovieUser,
  PendingMovie,
  Person,
  SearchResult,
  ShowDetail,
  ShowUser,
  SeasonScores,
  Stats,
  StreamingService,
  TmdbScore,
  User,
  WatchedLibrary,
  WatchProviders,
  Watchlist,
 Highlights, } from './types'

export function useMe() {
  return useQuery({
    queryKey: ['me'],
    queryFn: () => api.get<User>('/api/auth/me'),
    retry: (count, err) => !(err instanceof ApiError && err.status === 401) && count < 2,
    staleTime: 5 * 60 * 1000,
  })
}

export const useWatchlist = () =>
  useQuery({ queryKey: ['watchlist'], queryFn: () => api.get<Watchlist>('/api/watchlist') })

export const useWatched = () =>
  useQuery({ queryKey: ['watched'], queryFn: () => api.get<WatchedLibrary>('/api/library/watched') })

export const useCalendar = () =>
  useQuery({ queryKey: ['calendar'], queryFn: () => api.get<CalendarEpisode[]>('/api/calendar?days=60') })

export const useSearch = (q: string) =>
  useQuery({
    queryKey: ['search', q],
    queryFn: () => api.get<SearchResult[]>(`/api/search?q=${encodeURIComponent(q)}`),
    enabled: q.trim().length > 0,
    placeholderData: (prev) => prev,
  })

export const useLibrary = () =>
  useQuery({ queryKey: ['library'], queryFn: () => api.get<LibraryShow[]>('/api/library/shows') })

export const useShow = (id: number) =>
  useQuery({ queryKey: ['show', id], queryFn: () => api.get<ShowDetail>(`/api/shows/${id}`) })

export const useShowUser = (id: number) =>
  useQuery({ queryKey: ['show-user', id], queryFn: () => api.get<ShowUser>(`/api/shows/${id}/user`) })

export const useMovie = (id: number) =>
  useQuery({ queryKey: ['movie', id], queryFn: () => api.get<Movie>(`/api/movies/${id}`) })

export const useMovieUser = (id: number) =>
  useQuery({ queryKey: ['movie-user', id], queryFn: () => api.get<MovieUser>(`/api/movies/${id}/user`) })

// Slow-moving extras the server already caches for a day.
const EXTRAS_STALE_MS = 60 * 60 * 1000

// OMDb sometimes fails to answer in time. Such scores are asked for again a few
// times, so they fill in by themselves, but not for as long as an outage lasts.
const RETRY_AFTER_MS = [5_000, 15_000, 30_000]
const fillIn = {
  staleTime: (query: { state: { data?: { incomplete?: true } } }) => (query.state.data?.incomplete ? 0 : EXTRAS_STALE_MS),
  refetchInterval: (query: { state: { data?: { incomplete?: true }; dataUpdateCount: number } }) =>
    (query.state.data?.incomplete && RETRY_AFTER_MS[query.state.dataUpdateCount - 1]) || false,
}

export const usePerson = (id: number) =>
  useQuery({
    queryKey: ['person', id],
    queryFn: () => api.get<Person>(`/api/people/${id}`),
    staleTime: EXTRAS_STALE_MS,
    retry: (count, err) => !(err instanceof ApiError && err.status === 404) && count < 2,
  })

export const useProviders = (kind: 'shows' | 'movies', id: number) =>
  useQuery({
    queryKey: ['providers', kind, id],
    queryFn: () => api.get<WatchProviders>(`/api/${kind}/${id}/providers`),
    staleTime: EXTRAS_STALE_MS,
  })

export const useWatchRegions = () =>
  useQuery({
    queryKey: ['watch-regions'],
    queryFn: () => api.get<string[]>('/api/watch-regions'),
    staleTime: Infinity,
  })

/** Services available in the country, which is only part of the key: the server knows it. */
export const useStreamingServices = (region: string | null, enabled = true) =>
  useQuery({
    queryKey: ['streaming-services', region],
    queryFn: () => api.get<StreamingService[]>('/api/watch-providers'),
    staleTime: EXTRAS_STALE_MS,
    enabled: enabled && region !== null,
  })

/** Where the library's titles are included. Slow when not cached, so only asked for when filtering. */
export const useLibraryOffers = (enabled: boolean) =>
  useQuery({ queryKey: ['library-offers'], queryFn: () => api.get<LibraryOffers>('/api/library/offers'), enabled })

export const useImdb = (kind: 'shows' | 'movies', id: number) =>
  useQuery({
    queryKey: ['imdb', kind, id],
    queryFn: () => api.get<ImdbInfo>(`/api/${kind}/${id}/imdb`),
    ...fillIn,
  })

export const useTmdbScore = (kind: 'shows' | 'movies', id: number) =>
  useQuery({
    queryKey: ['tmdb-score', kind, id],
    queryFn: () => api.get<TmdbScore>(`/api/${kind}/${id}/tmdb-score`),
    staleTime: EXTRAS_STALE_MS,
  })

/** Each season costs one of OMDb's limited daily lookups, hence `enabled`. */
export const useSeasonScores = (showId: number, season: number, enabled: boolean) =>
  useQuery({
    queryKey: ['season-scores', showId, season],
    queryFn: () => api.get<SeasonScores>(`/api/shows/${showId}/seasons/${season}/scores`),
    ...fillIn,
    enabled,
  })

export const useSimilar = (kind: 'shows' | 'movies', id: number) =>
  useQuery({
    queryKey: ['similar', kind, id],
    queryFn: () => api.get<SearchResult[]>(`/api/${kind}/${id}/similar`),
    staleTime: EXTRAS_STALE_MS,
  })

export const useEpisode = (id: number) =>
  useQuery({
    queryKey: ['episode', id],
    queryFn: () => api.get<EpisodeDetails>(`/api/episodes/${id}`),
    staleTime: EXTRAS_STALE_MS,
  })

export const useHighlights = () =>
  useQuery({ queryKey: ['highlights'], queryFn: () => api.get<Highlights>('/api/library/highlights') })

export const useStats = () => useQuery({ queryKey: ['stats'], queryFn: () => api.get<Stats>('/api/stats') })

export const usePending = () =>
  useQuery({ queryKey: ['pending'], queryFn: () => api.get<PendingMovie[]>('/api/import/pending') })

export const useImportJob = (id: number | null) =>
  useQuery({
    queryKey: ['import-job', id],
    queryFn: () => api.get<ImportJob>(`/api/import/jobs/${id}`),
    enabled: id !== null,
    refetchInterval: (query) => (query.state.data?.status === 'RUNNING' || !query.state.data ? 2000 : false),
  })

export const useAdminOverview = () =>
  useQuery({ queryKey: ['admin-overview'], queryFn: () => api.get<AdminOverview>('/api/admin/overview') })

export const useSetupStatus = () =>
  useQuery({
    queryKey: ['setup-status'],
    queryFn: () => api.get<{ needsSetup: boolean }>('/api/setup-status'),
    staleTime: 60_000,
  })

// Home instances leave both fields empty: the legal page and its links
// only exist once the operator fills them in.
export const useLegalInfo = () =>
  useQuery({
    queryKey: ['legal-info'],
    queryFn: () => api.get<{ host: string | null; contact: string | null }>('/api/legal-info'),
    staleTime: Infinity,
  })

export const useAdminSettings = () =>
  useQuery({ queryKey: ['admin-settings'], queryFn: () => api.get<AdminSetting[]>('/api/admin/settings') })

export const useAdminUsers = (params: AdminUsersQuery) =>
  useQuery({
    queryKey: ['admin-users', params],
    queryFn: () => {
      const qs = new URLSearchParams({
        page: String(params.page),
        pageSize: String(params.pageSize),
        sort: params.sort,
        dir: params.dir,
        status: params.status,
        role: params.role,
      })
      if (params.search) qs.set('search', params.search)
      return api.get<AdminUsersPage>(`/api/admin/users?${qs.toString()}`)
    },
    // Keep the current page on screen while the next one loads (no flash to empty).
    placeholderData: (prev) => prev,
  })

/** Generic mutation: invalidates user-dependent caches after a write. */
export function useTracking() {
  const qc = useQueryClient()
  const invalidate = () =>
    qc.invalidateQueries({
      predicate: (q) =>
        ['watchlist', 'watched', 'calendar', 'library', 'stats', 'show-user', 'movie-user', 'pending', 'highlights', 'episode', 'library-offers'].includes(
          q.queryKey[0] as string,
        ),
    })
  return useMutation({
    mutationFn: ({ method, path, body }: { method: 'post' | 'put' | 'patch' | 'delete'; path: string; body?: unknown }) =>
      api[method]<unknown>(path, body),
    onSettled: invalidate,
  })
}
