import { skipToken } from '@reduxjs/toolkit/query/react'
import { useEffect, useMemo } from 'react'
import type { ApiError } from './api'
import type { Problem } from './data'
import { dataApi, errorOf } from './data'
import type { RootState } from './store'
import { store } from './store'

/** Anything older than this many seconds is checked again when a screen opens. It still shows at once. */
const STALE = 30

type Raw = { currentData?: unknown; data?: unknown; error?: unknown; refetch: () => unknown }
export type Query<T> = { data: T | undefined; error: ApiError | null; isPending: boolean; refetch: () => unknown }

function useResult<T>(q: Raw, data: unknown): Query<T> {
  const problem = q.error as Problem | undefined
  const error = useMemo(() => (problem ? errorOf(problem) : null), [problem])
  return { data: data as T | undefined, error, isPending: data === undefined && !error, refetch: q.refetch }
}

/** Read from the API, kept in the store by its address. Pass null to wait. */
export function useApi<T>(path: string | null): Query<T> {
  const q = dataApi.useGetQuery(path ?? skipToken, { refetchOnMountOrArgChange: STALE })
  return useResult<T>(q, q.currentData)
}

/** The same, and read again now and then, and on coming back to the window: for what others change. */
export function usePolled<T>(path: string | null, seconds = 30): Query<T> {
  const query = useApi<T>(path)
  const { refetch } = query
  useEffect(() => {
    if (!path) return
    const again = () => void (document.hidden || refetch())
    const timer = setInterval(again, seconds * 1000)
    window.addEventListener('focus', again)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', again)
    }
  }, [path, refetch, seconds])
  return query
}

/** The same for lists: keeps showing the last page while the next one loads. */
export function useList<T>(path: string | null): Query<T> & { isOld: boolean } {
  const q = dataApi.useGetQuery(path ?? skipToken, { refetchOnMountOrArgChange: STALE })
  return { ...useResult<T>(q, q.data), isOld: q.data !== undefined && q.currentData === undefined }
}

/** Always from the server: for what changes every few seconds. */
export function useFresh<T>(path: string): Query<T> {
  const q = dataApi.useFreshQuery(path, { refetchOnMountOrArgChange: true })
  return useResult<T>(q, q.currentData)
}

/** Read one time, and again only when asked. */
export function useOnce<T>(path: string): Query<T> {
  const q = dataApi.useOnceQuery(path, { refetchOnMountOrArgChange: true })
  return useResult<T>(q, q.currentData)
}

export function useFileText(id: string, address: string, wanted: boolean): Query<string> {
  const q = dataApi.useFileQuery(wanted ? { id, address } : skipToken)
  return useResult<string>(q, q.currentData)
}

/** Load something before it is needed, so it opens at once. */
export const prefetch = (path: string) => void store.dispatch(dataApi.util.prefetch('get', path, { ifOlderThan: STALE }))

const queries = (s: RootState) => Object.values(s.data.queries)
export const isBusy = (s: RootState) => queries(s).some((q) => q?.status === 'pending')

/** Once nothing is loading. */
function settled(): Promise<void> {
  return new Promise((done) => {
    const check = () => {
      if (isBusy(store.getState())) return
      stop()
      // A refresh that was waiting for another request starts just after it.
      setTimeout(() => (isBusy(store.getState()) ? void settled().then(done) : done()))
    }
    const stop = store.subscribe(check)
    check()
  })
}

/** After a change: load again whatever is on screen, and forget the rest. */
export async function refreshAll() {
  store.dispatch(dataApi.util.invalidateTags(['All']))
  await settled()
}

/** The same, for some addresses only. */
export async function refreshWhere(test: (path: string) => boolean) {
  const paths = queries(store.getState()).flatMap((q) => {
    const path = String(q?.originalArgs)
    return q?.endpointName === 'get' && test(path) ? [path] : []
  })
  store.dispatch(dataApi.util.invalidateTags(paths.map((id) => ({ type: 'Path' as const, id }))))
  await settled()
}

export const forgetAll = () => void store.dispatch(dataApi.util.resetApiState())
