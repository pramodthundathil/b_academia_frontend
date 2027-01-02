import { useState } from 'react'
import { DataList } from '../../components/DataList'
import { PageHead } from '../../components/ui'
import { useCan } from '../../lib/session'
import type { Lead } from '../../lib/types'
import { CallForm } from './forms'
import { callColumn, followUpColumn, leadColumn, stageColumn } from './parts'

export default function FollowUpsPage() {
  const can = useCan()
  const [calling, setCalling] = useState<Lead | null>(null)
  return (
    <>
      <PageHead title="Follow-ups" note="Who to contact next, the most overdue first." />
      <DataList<Lead>
        url="/leads/"
        fixed={{ planned: '1', ordering: 'follow_up' }}
        search="Search name, phone or email"
        kpis={[
          { show: '', label: 'All planned', icon: 'calendar' },
          { show: 'overdue', label: 'Overdue', icon: 'alert', tone: 'bad' },
          { show: 'today', label: 'Today', icon: 'clock', tone: 'warn' },
          { show: 'upcoming', label: 'Later', icon: 'next' },
        ]}
        columns={[
          leadColumn,
          followUpColumn,
          callColumn,
          stageColumn,
          { head: 'Given to', cell: (l) => l.assigned_to || 'Nobody' },
          ...(can('lead.update')
            ? [
                {
                  head: 'Actions',
                  right: true,
                  cell: (l: Lead) => (
                    <button type="button" className="link" onClick={() => setCalling(l)}>
                      Log call
                    </button>
                  ),
                },
              ]
            : []),
        ]}
        empty="No follow-ups planned. Plan one from a lead, or when you log a call."
      />
      {calling && <CallForm lead={calling} onClose={() => setCalling(null)} />}
    </>
  )
}
