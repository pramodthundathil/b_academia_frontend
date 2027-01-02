import { Link } from 'react-router'
import { Badge, Who } from '../../components/ui'
import type { Column } from '../../components/DataList'
import { date, due, dueOn, when } from '../../lib/format'
import type { Lead } from '../../lib/types'
import { nameIn, CALL_STATUSES } from './options'

export const leadColumn: Column<Lead> = {
  head: 'Lead',
  sort: 'name',
  cell: (l) => <Who name={l.name} to={`/crm/leads/${l.id}`} note={l.phone || l.email} />,
}
export const stageColumn: Column<Lead> = { head: 'Stage', cell: (l) => <Badge value={l.stage_kind}>{l.stage}</Badge> }
export const callColumn: Column<Lead> = {
  head: 'Last call',
  sort: 'called',
  cell: (l) =>
    l.last_call_status ? (
      <>
        <Badge value={l.last_call_status}>{nameIn(CALL_STATUSES, l.last_call_status)}</Badge>
        <p className="mt-1 text-xs text-ink-2">{when(l.last_call_at)}</p>
      </>
    ) : (
      'Not called'
    ),
}
export const followUpColumn: Column<Lead> = { head: 'Follow-up', sort: 'follow_up', cell: (l) => <FollowUp lead={l} /> }

export function FollowUp({ lead }: { lead: Lead }) {
  const at = lead.next_follow_up_at
  if (!at) return '–'
  const { text, late } = lead.follow_up_has_time ? due(at) : dueOn(at)
  return <span title={lead.follow_up_has_time ? when(at) : date(at)} className={late ? 'font-medium text-bad' : ''}>{text}</span>
}

/** One bar for each row, all measured against the longest. */
export function Bars({ rows }: { rows: { key: string; name: string; value: number; to: string }[] }) {
  const most = Math.max(1, ...rows.map((r) => r.value))
  return (
    <ul className="p-3">
      {rows.map((r) => (
        <li key={r.key}>
          <Link to={r.to} className="block rounded-xl px-2 py-2.5 hover:bg-canvas">
            <span className="flex justify-between gap-3">
              <span className="min-w-0 break-words">{r.name}</span>
              <span className="font-medium tabular-nums">{r.value}</span>
            </span>
            <span aria-hidden className="mt-1.5 block h-2 rounded-full bg-canvas">
              <span className="block h-2 rounded-full bg-link" style={{ width: `${(r.value / most) * 100}%` }} />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
