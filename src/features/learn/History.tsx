import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { DataList } from '../../components/DataList'
import { date, spent } from '../../lib/format'
import type { Seen } from '../../lib/types'

type Props = { url: string; search?: string; to?: (topicId: string) => string; note?: (row: Seen) => ReactNode; empty: string }

/** What one student watched and opened, latest first. */
export function History({ url, search, to, note, empty }: Props) {
  return (
    <DataList<Seen>
      url={url}
      search={search}
      columns={[
        {
          head: 'Name',
          cell: (s) => (
            <>
              {to && s.topic_id ? (
                <Link to={to(s.topic_id)} className="link">
                  {s.title}
                </Link>
              ) : (
                <span className="font-medium">{s.title}</span>
              )}
              <p className="text-ink-2">{[s.course, s.subject, s.lesson, s.topic].filter(Boolean).join(', ')}</p>
            </>
          ),
        },
        { head: 'Last opened', cell: (s) => date(s.last_seen_at) },
        { head: 'Time watched', cell: (s) => (s.kind === 'recording' ? spent(s.watched_seconds) : '–') },
        {
          head: 'Result',
          cell: (s) => (
            <>
              {s.kind === 'recording' ? `${s.percent}% watched` : s.percent ? `${s.percent}% read` : 'Opened'} {s.completed_at && <span className="text-ok">(done)</span>} {note?.(s)}
            </>
          ),
        },
      ]}
      empty={empty}
    />
  )
}
