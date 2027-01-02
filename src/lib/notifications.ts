import { api } from './api'
import { refreshWhere } from './query'
import type { AppNotification } from './types'

const refresh = () => refreshWhere((path) => path.startsWith('/notifications/'))

export async function markRead(n: AppNotification) {
  if (n.read_at) return
  await api.post(`/notifications/${n.id}/read/`).catch(() => {})
  await refresh()
}

export async function markAllRead() {
  await api.post('/notifications/read-all/')
  await refresh()
}
