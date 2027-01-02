import { useEffect } from 'react'
import { api, getAccess, refreshAccess, setAccess, whenSignedOut } from './api'
import { errorOf, problemOf } from './data'
import { setAcademyFormat, textOn } from './format'
import { forgetAll } from './query'
import { sessionActions, store, useStore } from './store'
import type { Me } from './types'

const STALE = 5 * 60_000

/** The browser tab carries the academy's name and logo, and the platform's own when nobody is signed in. */
function dressTab(me: Me | null) {
  document.title = me ? `${me.academy.name} · ${portalOf(me)}` : 'B Academia'
  const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
  if (!icon) return
  icon.removeAttribute('type') // a logo may be a PNG, JPG, WEBP or SVG
  icon.href = me?.academy.logo || '/favicon.svg'
}

async function fetchMe(): Promise<Me | null> {
  if (!getAccess() && !(await refreshAccess())) return null
  const me = await api.get<Me>('/me/')
  setAcademyFormat(me.academy.timezone, me.academy.currency)
  const root = document.documentElement.style
  root.setProperty('--brand', me.academy.primary_color)
  root.setProperty('--on-brand', textOn(me.academy.primary_color))
  dressTab(me)
  return me
}

let loading: Promise<void> | null = null

/** Find out who is signed in. Runs once at a time. */
export function loadSession(): Promise<void> {
  store.dispatch(sessionActions.loading())
  loading ??= fetchMe()
    .then(
      (me) => void store.dispatch(sessionActions.loaded(me)),
      (error) => void store.dispatch(sessionActions.failed(problemOf(error))),
    )
    .finally(() => {
      loading = null
    })
  return loading
}

function forget() {
  setAccess(null)
  document.documentElement.removeAttribute('style')
  dressTab(null)
  store.dispatch(sessionActions.loaded(null))
  // Once the screens that were showing it have closed.
  setTimeout(forgetAll)
}

whenSignedOut(forget)

export function useSession() {
  const { me, status, problem, loadedAt } = useStore((s) => s.session)
  useEffect(() => {
    if (Date.now() - store.getState().session.loadedAt > STALE) void loadSession()
  }, [loadedAt])
  return { data: me, error: problem && errorOf(problem), isPending: status === 'loading', refetch: loadSession }
}

/** The signed-in person. Only for screens inside the app shell. */
export function useMe(): Me {
  const me = useStore((s) => s.session.me)
  if (!me) throw new Error('Not signed in')
  return me
}

/** Chooses the student screens. What anyone may do is still decided by the server. */
export const isStudent = (me: Me): boolean => me.role.base_type === 'student'

export const isTrainer = (me: Me): boolean => me.role.base_type === 'trainer'

export const portalOf = (me: Me): string => (isStudent(me) ? 'Student portal' : isTrainer(me) ? 'Trainer portal' : 'Academy portal')

/** Hides buttons people cannot use. The server checks every request again. */
export function useCan(): (permission: string) => boolean {
  const me = useMe()
  return (permission) => me.permissions.includes(permission)
}

export async function signIn(token: string) {
  setAccess(token)
  forgetAll()
  store.dispatch(sessionActions.loaded(await fetchMe()))
}

export async function signOut() {
  await api.post('/auth/logout/')
  forget()
}
