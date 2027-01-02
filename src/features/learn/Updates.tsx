import { useNavigate } from 'react-router'
import type { IconName } from '../../components/icons'
import { Icon } from '../../components/icons'
import { Panel } from '../../components/ui'
import { ago } from '../../lib/format'
import { markAllRead, markRead } from '../../lib/notifications'
import { usePolled } from '../../lib/query'
import type { AppNotification, NotificationPage } from '../../lib/types'

const FEW = 4
const ICONS: Record<AppNotification['kind'], IconName> = { live_class: 'video', assignment: 'pencil', exam: 'exam', payment: 'wallet', certificate: 'award', lead: 'phone', general: 'bell' }

/** What is new for a student: marks, approvals, fees. Each stays until it is opened. */
export function Updates({ className = '' }: { className?: string }) {
  const navigate = useNavigate()
  const { data } = usePolled<NotificationPage>(`/notifications/?unread=1&page_size=${FEW}`)
  if (!data?.count) return null
  const open = async (n: AppNotification) => {
    await markRead(n)
    if (n.link) navigate(n.link)
  }
  return (
    <Panel
      title={`New for you (${data.count})`}
      icon="bell"
      className={className}
      action={
        <button type="button" className="link" onClick={() => void markAllRead()}>
          Mark all read
        </button>
      }
    >
      <ul className="divide-y divide-line">
        {data.results.map((n) => (
          <li key={n.id}>
            <button type="button" onClick={() => void open(n)} className="flex w-full items-start gap-3 px-5 py-3 text-left hover:bg-canvas">
              <Icon name={ICONS[n.kind] ?? 'bell'} className="mt-0.5 size-5 shrink-0 text-link" />
              <span className="min-w-0 flex-1">
                <span className="block font-medium break-words">{n.title}</span>
                {n.body && <span className="line-clamp-2 text-sm break-words text-ink-2">{n.body}</span>}
              </span>
              <span className="shrink-0 text-xs text-ink-2">{ago(n.created_at)}</span>
            </button>
          </li>
        ))}
      </ul>
    </Panel>
  )
}
