// The conversation with our mobile app, when one of our pages is open inside it. The app's side is in
// mobile/src/features/live/LiveClassModal.tsx and mobile/src/components/BookReaderModal.tsx.
import { setAccess, signInThroughApp } from './api'
import type { ReadingProgress } from './types'

type ToApp =
  | { type: 'token'; id: number; fresh: boolean }
  | { type: 'allow'; id: number; kind: 'audio' | 'video' }
  | { type: 'ended'; reason: string; message: string }
  | { type: 'read'; progress: ReadingProgress }
  | { type: 'close' }

type Bridge = { postMessage: (text: string) => void }
const bridge = () => (globalThis as unknown as { ReactNativeWebView?: Bridge }).ReactNativeWebView

const WAIT = 15_000
const waiting = new Map<number, (token: string | null) => void>()
const asking = new Map<number, (isAllowed: boolean) => void>()
let count = 0

export const tellApp = (message: ToApp) => bridge()?.postMessage(JSON.stringify(message))

function askToken(fresh: boolean): Promise<string | null> {
  return new Promise((done) => {
    const id = ++count
    waiting.set(id, done)
    setTimeout(() => waiting.delete(id) && done(null), WAIT)
    tellApp({ type: 'token', id, fresh })
  })
}

export const isInApp = () => !!bridge()

/**
 * The phone gives the microphone and camera to the app, so the app has to ask for them, not this page.
 * The student may take as long as they like to answer.
 */
export function allowedByApp(kind: 'audio' | 'video'): Promise<boolean> {
  return new Promise((done) => {
    const id = ++count
    asking.set(id, done)
    tellApp({ type: 'allow', id, kind })
  })
}

/** Signs this page in through the app. False when the page is not inside it. */
export async function connectToApp(): Promise<boolean> {
  if (!bridge()) return false
  window.addEventListener('academia-token', (event) => {
    const { id, token } = (event as CustomEvent<{ id: number; token: string | null }>).detail
    waiting.get(id)?.(token)
    waiting.delete(id)
  })
  window.addEventListener('academia-allow', (event) => {
    const { id, isAllowed } = (event as CustomEvent<{ id: number; isAllowed: boolean }>).detail
    asking.get(id)?.(isAllowed)
    asking.delete(id)
  })
  signInThroughApp(() => askToken(true)) // the last one was too old
  const token = await askToken(false)
  setAccess(token)
  return !!token
}
