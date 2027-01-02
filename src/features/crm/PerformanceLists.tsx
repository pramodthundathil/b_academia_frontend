import { useEffect, useRef } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import type { Column } from '../../components/DataList'
import { DataList } from '../../components/DataList'
import { Badge, Who } from '../../components/ui'
import { date, when } from '../../lib/format'
import { useCan } from '../../lib/session'
import type { FinishedFollowUp, Lead, LeadCall } from '../../lib/types'
import { CALL_STATUSES, nameIn, SOURCES } from './options'
import { stageColumn } from './parts'
import type { Period } from './period'

const LISTS = [
  { key: 'calls', label: 'Calls' },
  { key: 'follow-ups', label: 'Follow-ups done' },
  { key: 'new', label: 'New leads' },
  { key: 'closed', label: 'Joined and lost' },
]

/** What the numbers of a period count, for one person or for everyone. */
export function PerformanceLists({ person, period, query }: { person?: string; period: Period; query: string }) {
  const all = useCan()('lead.view_all')
  const [params] = useSearchParams()
  const { hash, key } = useLocation()
  const top = useRef<HTMLDivElement>(null)
  // A number was pressed: go down to its list.
  useEffect(() => {
    if (hash === '#list') top.current?.scrollIntoView()
  }, [hash, key])
  const now = LISTS.find((l) => l.key === params.get('list'))?.key ?? 'calls'
  const props = { person, ...period }
  return (
    <div ref={top} className="scroll-mt-24">
      <nav aria-label="Lists" className="pills mb-4 w-fit">
        {LISTS.map((l) => (
          <Link key={l.key} to={`?${query}&list=${l.key}`} preventScrollReset aria-current={l.key === now ? 'page' : undefined} className="pill">
            {l.label}
          </Link>
        ))}
      </nav>
      {!all && (now === 'calls' || now === 'follow-ups') && <p className="mb-4 text-ink-2">Work on leads that someone else has now is counted above, but not listed.</p>}
      {now === 'calls' && <Calls {...props} />}
      {now === 'follow-ups' && <FollowUps {...props} />}
      {now === 'new' && <NewLeads {...props} />}
      {now === 'closed' && <Closed {...props} />}
    </div>
  )
}

type ListProps = Period & { person?: string }

const only = <T,>(wanted: boolean, column: Column<T>): Column<T>[] => (wanted ? [column] : [])
const leadName: Column<Lead> = { head: 'Lead', sort: 'name', cell: (l) => <Who name={l.name} to={`/crm/leads/${l.id}`} note={l.phone || l.email} /> }
const source: Column<Lead> = { head: 'Source', cell: (l) => nameIn(SOURCES, l.source) }
const added: Column<Lead> = { head: 'Added', sort: 'added', cell: (l) => date(l.created_at) }
const givenTo: Column<Lead> = { head: 'Given to', cell: (l) => l.assigned_to || <span className="text-warn">Nobody</span> }

function Calls({ person, from, to }: ListProps) {
  return (
    <DataList<LeadCall>
      url="/calls/"
      fixed={{ from, to, ...(person && { agent: person }) }}
      search="Search lead, phone or note"
      filters={[{ name: 'status', label: 'Status', options: CALL_STATUSES }]}
      columns={[
        { head: 'Lead', cell: (c) => <Who name={c.lead} to={`/crm/leads/${c.lead_id}`} note={c.phone} /> },
        { head: 'Status', cell: (c) => <Badge value={c.call_status}>{nameIn(CALL_STATUSES, c.call_status)}</Badge> },
        { head: 'Minutes', right: true, cell: (c) => c.duration_minutes ?? '–' },
        { head: 'Note', cell: (c) => <span className="line-clamp-2 whitespace-pre-line">{c.text || '–'}</span> },
        ...only<LeadCall>(!person, { head: 'By', cell: (c) => c.by || '–' }),
        { head: 'When', sort: 'when', cell: (c) => when(c.created_at) },
      ]}
      empty="No calls in these days."
    />
  )
}

function FollowUps({ person, from, to }: ListProps) {
  return (
    <DataList<FinishedFollowUp>
      url="/crm/follow-ups/"
      fixed={{ from, to, ...(person && { agent: person }) }}
      search="Search lead, phone or note"
      filters={[{ name: 'show', label: 'Show', options: [{ value: 'on_time', label: 'On time' }, { value: 'late', label: 'Late' }] }]}
      columns={[
        { head: 'Lead', cell: (f) => <Who name={f.lead} to={`/crm/leads/${f.lead_id}`} note={f.phone} /> },
        { head: 'Due', cell: (f) => (f.has_time ? when(f.due_at) : date(f.due_at)) },
        { head: 'On time', cell: (f) => (f.days_late ? <span className="text-bad">{f.days_late} {f.days_late === 1 ? 'day' : 'days'} late</span> : 'On time') },
        { head: 'How', cell: (f) => (f.ended?.kind === 'call' ? `Call: ${nameIn(CALL_STATUSES, f.ended.call_status).toLowerCase()}` : 'Message or visit') },
        { head: 'Note', cell: (f) => <span className="line-clamp-2 whitespace-pre-line">{f.ended?.text || '–'}</span> },
        ...only<FinishedFollowUp>(!person, { head: 'By', cell: (f) => f.ended?.by || '–' }),
        { head: 'Done', sort: 'when', cell: (f) => when(f.ended?.created_at ?? null) },
      ]}
      empty="No follow-ups were done in these days."
    />
  )
}

function NewLeads({ person, from, to }: ListProps) {
  return (
    <DataList<Lead>
      url="/leads/"
      fixed={{ added_from: from, added_to: to, ...(person && { assigned_to: person }) }}
      search="Search name, phone or email"
      filters={[{ name: 'source', label: 'Source', options: SOURCES }]}
      columns={[leadName, stageColumn, source, ...only(!person, givenTo), added]}
      empty="No leads were added in these days."
    />
  )
}

function Closed({ person, from, to }: ListProps) {
  return (
    <DataList<Lead>
      url="/leads/"
      fixed={{ closed_from: from, closed_to: to, ...(person && { assigned_to: person }) }}
      search="Search name, phone or email"
      filters={[{ name: 'show', label: 'Show', options: [{ value: 'won', label: 'Joined' }, { value: 'lost', label: 'Lost' }] }]}
      columns={[
        leadName,
        stageColumn,
        source,
        ...only(!person, givenTo),
        added,
        { head: 'Closed', sort: 'closed', cell: (l) => date(l.closed_at) },
        { head: 'Why lost', cell: (l) => l.lost_reason || '–' },
      ]}
      empty="No leads joined or were lost in these days."
    />
  )
}
