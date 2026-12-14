import { createApi, fakeBaseQuery } from '@reduxjs/toolkit/query/react'
import { ApiError, api, messageOf } from './api'

/** An error in a form the store can keep. */
export type Problem = { status: number; code: string; message: string; details: Record<string, unknown> }

export const problemOf = (error: unknown): Problem =>
  error instanceof ApiError
    ? { status: error.status, code: error.code, message: error.message, details: error.details }
    : { status: -1, code: 'error', message: messageOf(error), details: {} }

export const errorOf = (p: Problem): ApiError => new ApiError(p.status, p.code, p.message, p.details)

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms))

/** Try once more, but only when the server or network had a hiccup. */
async function read(work: () => Promise<unknown>): Promise<{ data: unknown } | { error: Problem }> {
  for (let again = true; ; again = false) {
    try {
      return { data: (await work()) ?? null }
    } catch (error) {
      const problem = problemOf(error)
      if (!again || !(problem.status === 0 || problem.status >= 500)) return { error: problem }
      await wait(1000)
    }
  }
}

type Tag = 'All' | 'Path'

/** Everything read from the server is kept in the store, by its address, so going back to a screen shows it at once. */
export const dataApi = createApi({
  reducerPath: 'data',
  baseQuery: fakeBaseQuery<Problem>(),
  tagTypes: ['All', 'Path'] satisfies Tag[],
  keepUnusedDataFor: 5 * 60,
  endpoints: (build) => ({
    get: build.query<unknown, string>({
      queryFn: (path) => read(() => api.get(path)),
      providesTags: (_, __, path) => ['All', { type: 'Path', id: path }],
    }),
    /** Never kept: for what changes every few seconds. */
    fresh: build.query<unknown, string>({
      queryFn: (path) => read(() => api.get(path)),
      providesTags: ['All'],
      keepUnusedDataFor: 0,
    }),
    /** Never kept and never refreshed on its own: a running exam must not replace what is being typed. */
    once: build.query<unknown, string>({
      queryFn: (path) => read(() => api.get(path)),
      keepUnusedDataFor: 0,
    }),
    /** The words of a text file. Its address changes with time; its id does not. */
    file: build.query<string, { id: string; address: string }>({
      queryFn: async ({ address }) => {
        const answer = await fetch(address).catch(() => null)
        if (!answer?.ok) return { error: problemOf(new Error('Could not open the file.')) }
        return { data: await answer.text() }
      },
      serializeQueryArgs: ({ queryArgs }) => queryArgs.id,
    }),
  }),
})
