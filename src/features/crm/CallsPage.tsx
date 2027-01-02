import { DataList } from '../../components/DataList'
import { Badge, PageHead, Who } from '../../components/ui'
import { when } from '../../lib/format'
import type { LeadCall } from '../../lib/types'
import { CALL_STATUSES, DIRECTIONS, nameIn } from './options'

export default function CallsPage() {
  return (
    <>
      <PageHead title="Calls" note="Every call that was logged, the latest first." />
      <DataList<LeadCall>
        url="/calls/"
        search="Search lead, phone or note"
        kpis={[
          { show: '', label: 'All calls', icon: 'phone' },
          { show: 'today', label: 'Today', icon: 'clock' },
          { show: 'connected', label: 'Connected', icon: 'check', tone: 'ok' },
          { show: 'call_back', label: 'To call back', icon: 'calendar' },
          { show: 'not_reached', label: 'Not reached', icon: 'alert', tone: 'warn' },
        ]}
        filters={[
          { name: 'status', label: 'Status', options: CALL_STATUSES },
          { name: 'direction', label: 'Who called', options: DIRECTIONS },
        ]}
        columns={[
          { head: 'Lead', cell: (c) => <Who name={c.lead} to={`/crm/leads/${c.lead_id}`} note={c.phone} /> },
          { head: 'Status', cell: (c) => <Badge value={c.call_status}>{nameIn(CALL_STATUSES, c.call_status)}</Badge> },
          { head: 'Who called', cell: (c) => nameIn(DIRECTIONS, c.direction) },
          { head: 'Minutes', cell: (c) => c.duration_minutes ?? '–' },
          { head: 'Note', cell: (c) => <span className="line-clamp-2 whitespace-pre-line">{c.text || '–'}</span> },
          { head: 'By', cell: (c) => c.by || '–' },
          { head: 'When', sort: 'when', cell: (c) => when(c.created_at) },
        ]}
        empty="No calls logged yet. Open a lead and press Log call."
      />
    </>
  )
}
