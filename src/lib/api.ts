// The only place that talks to the server.

export class ApiError extends Error {
  status: number
  code: string
  details: Record<string, unknown>
  /** Seconds to wait before asking again, when the server says so. */
  retryAfter = 0

  constructor(status: number, code: string, message: string, details: Record<string, unknown> = {}) {
    super(message)
    this.status = status
    this.code = code
    this.details = details
  }
}

// Kept in memory only, so a script injected into the page cannot read it from storage.
let access: string | null = null
let onSignedOut = () => {}
let refreshing: Promise<string | null> | null = null
let askApp: (() => Promise<string | null>) | null = null

export const getAccess = () => access
export const setAccess = (token: string | null) => {
  access = token
}
/** Inside the mobile app, the app is what is signed in. It keeps the refresh token to itself. */
export const signInThroughApp = (ask: () => Promise<string | null>) => {
  askApp = ask
}
export const whenSignedOut = (fn: () => void) => {
  onSignedOut = fn
}

async function send<T>(path: string, method: string, body?: unknown, keepalive = false): Promise<T> {
  const headers: Record<string, string> = {}
  if (access) headers.Authorization = `Bearer ${access}`
  const isFile = body instanceof FormData || body instanceof Blob
  if (body instanceof Blob) headers['Content-Type'] = 'application/octet-stream'
  else if (body !== undefined && !isFile) headers['Content-Type'] = 'application/json'
  let response: Response
  try {
    response = await fetch(`/api/v1${path}`, {
      method,
      headers,
      keepalive,
      body: body === undefined ? undefined : isFile ? body : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, 'offline', 'Could not reach the server. Check your connection and try again.')
  }
  if (response.status === 204) return undefined as T
  const data = await response.json().catch(() => null)
  if (!response.ok || data === null) {
    const e = data?.error
    const problem = new ApiError(
      response.status,
      e?.code ?? 'error',
      e?.message ?? 'Something went wrong on the server. Please try again.',
      e?.details,
    )
    problem.retryAfter = Number(response.headers.get('Retry-After')) || 0
    throw problem
  }
  return data as T
}

const academyOf = (token: string): string => JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).academy_id

async function swapToken(): Promise<string | null> {
  if (askApp) return (access = await askApp())
  const before = access
  try {
    const { access: token } = await send<{ access: string | null }>('/auth/refresh/', 'POST')
    // Another tab switched academy: start again rather than mix the two.
    if (before && token && academyOf(before) !== academyOf(token)) window.location.reload()
    access = token
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error
    access = null
  }
  return access
}

/** Get a new access token. Runs once at a time, across every open tab. */
export function refreshAccess(): Promise<string | null> {
  refreshing ??= (
    navigator.locks ? navigator.locks.request('refresh', swapToken) : swapToken()
  ).finally(() => {
    refreshing = null
  }) as Promise<string | null>
  return refreshing
}

async function call<T>(path: string, method: string, body?: unknown, keepalive = false): Promise<T> {
  const used = access
  try {
    return await send<T>(path, method, body, keepalive)
  } catch (error) {
    if (!used || !(error instanceof ApiError) || error.status !== 401) throw error
    if (!(await refreshAccess())) {
      onSignedOut()
      throw error
    }
    return send<T>(path, method, body)
  }
}

/** Longer than this, it is better to show the problem than to keep someone waiting. */
const LONGEST_WAIT = 30

/** Reading is safe to repeat. After "too many requests", wait as long as the server asks and try once more. */
async function read<T>(path: string): Promise<T> {
  try {
    return await call<T>(path, 'GET')
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 429 || error.retryAfter > LONGEST_WAIT) throw error
    await new Promise((done) => setTimeout(done, (error.retryAfter || 1) * 1000 + Math.random() * 1000))
    return call<T>(path, 'GET')
  }
}

export const api = {
  get: read,
  /** `keepalive` lets the request finish even if the page is closing. */
  post: <T>(path: string, body: unknown = {}, keepalive = false) => call<T>(path, 'POST', body, keepalive),
  put: <T>(path: string, body: unknown) => call<T>(path, 'PUT', body),
  patch: <T>(path: string, body: unknown) => call<T>(path, 'PATCH', body),
  delete: (path: string) => call<void>(path, 'DELETE'),
}

export const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : 'Something went wrong.'
