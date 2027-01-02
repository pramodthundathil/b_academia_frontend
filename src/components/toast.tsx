import { useEffect } from 'react'
import { messageOf } from '../lib/api'
import { leaves } from '../lib/motion'
import { refreshAll } from '../lib/query'
import { loadSession } from '../lib/session'
import { messaged, store, useStore } from '../lib/store'
import { Icon } from './icons'

let nextId = 0

export const toast = (text: string, bad = false) => void store.dispatch(messaged({ text, bad, id: ++nextId }))

/** After a change, refresh whatever is on screen and confirm it. */
export async function saved(text: string) {
  toast(text)
  void loadSession()
  await refreshAll()
}

export async function copyText(text: string, done: string) {
  try {
    await navigator.clipboard.writeText(text)
    toast(done)
  } catch {
    toast('Could not copy. Select the text and copy it yourself.', true)
  }
}

/** Run a one-click change. Any problem is shown as a message. */
export async function act(work: () => Promise<unknown>, done: string) {
  try {
    await work()
    await saved(done)
  } catch (error) {
    toast(messageOf(error), true)
  }
}

export function Toasts() {
  const message = useStore((s) => s.ui.message)
  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => store.dispatch(messaged(null)), message.bad ? 8000 : 4000)
    return () => clearTimeout(timer)
  }, [message])
  return (
    <div role="status" className="pointer-events-none fixed inset-x-4 bottom-24 z-50 mx-auto max-w-md lg:bottom-6">
      {message && (
        <p key={message.id} ref={leaves} className={`rise pointer-events-auto flex items-center gap-3 rounded-xl px-4 py-3 text-white shadow-pop ${message.bad ? 'bg-bad' : 'bg-ink'}`}>
          <Icon name={message.bad ? 'alert' : 'check'} className={`size-5 ${message.bad ? '' : 'text-coral'}`} />
          {message.text}
        </p>
      )}
    </div>
  )
}
