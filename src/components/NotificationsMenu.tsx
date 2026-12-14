import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { api } from '../lib/api'
import { ago, when } from '../lib/format'
import { refreshWhere, useApi } from '../lib/query'
import type { AppNotification, NotificationPage } from '../lib/types'
import { Icon } from './icons'

/** Bell icon and notification panel for students and members. */
export function NotificationsMenu() {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  const { key } = useLocation()
  const { data, refetch } = useApi<NotificationPage>('/notifications/?page_size=20')

  useEffect(() => {
    setOpen(false)
  }, [key])

  useEffect(() => {
    const timer = setInterval(() => void refetch(), 30_000)
    const onFocus = () => void refetch()
    window.addEventListener('focus', onFocus)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', onFocus)
    }
  }, [refetch])

  useEffect(() => {
    if (!open) return
    const away = (e: Event) => !box.current?.contains(e.target as Node) && setOpen(false)
    const escape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      box.current?.querySelector('button')?.focus()
    }
    document.addEventListener('pointerdown', away)
    document.addEventListener('focusin', away)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', away)
      document.removeEventListener('focusin', away)
      document.removeEventListener('keydown', escape)
    }
  }, [open])

  const unread = data?.unread_count ?? 0
  const items = data?.results ?? []

  const openNotification = async (n: AppNotification) => {
    setOpen(false)
    if (!n.read_at) {
      await api.post(`/notifications/${n.id}/read/`).catch(() => {})
      await refreshWhere((p) => p.startsWith('/notifications/'))
    }
    if (n.link) navigate(n.link)
  }

  const markAll = async () => {
    await api.post('/notifications/read-all/')
    await refreshWhere((p) => p.startsWith('/notifications/'))
  }

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
        aria-expanded={open}
        onClick={() => {
          const next = !open
          setOpen(next)
          if (next) void refetch()
        }}
        className="btn-icon relative"
      >
        <Icon name="bell" className="size-5" />
        {unread > 0 && (
          <span className="absolute top-1 right-1 flex min-w-4 items-center justify-center rounded-full bg-coral px-1 text-[10px] leading-4 font-semibold text-white">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>
      {open && (
        <div
          role="region"
          aria-label="Notifications"
          className="rise fixed inset-x-3 top-16 z-50 max-h-[75vh] overflow-y-auto rounded-card border border-line bg-white p-2 text-ink shadow-pop sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2 sm:w-96"
        >
          <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2">
            <h2 className="text-sm font-semibold">Notifications</h2>
            {unread > 0 && (
              <button type="button" className="link text-xs" onClick={markAll}>
                Mark all read
              </button>
            )}
          </div>
          {items.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-ink-2">No notifications yet.</p>
          ) : (
            <ul className="divide-y divide-line">
              {items.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => void openNotification(n)}
                    className={`flex w-full items-start gap-2.5 rounded-xl px-3 py-2.5 text-left transition hover:bg-canvas ${n.read_at ? '' : 'bg-brand-soft/60'}`}
                  >
                    <span className={`mt-1.5 size-2 shrink-0 rounded-full ${n.read_at ? 'bg-transparent' : 'bg-brand'}`} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium break-words text-ink">{n.title}</span>
                      {n.body && <span className="mt-0.5 block text-xs break-words text-ink-2">{n.body}</span>}
                      <span className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-ink-2">
                        {n.scheduled_at && <span>Class time: {when(n.scheduled_at)}</span>}
                        <span>{ago(n.created_at)}</span>
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
