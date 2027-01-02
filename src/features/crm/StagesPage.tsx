import { useState } from 'react'
import { DataList } from '../../components/DataList'
import { FormModal } from '../../components/Form'
import { Icon } from '../../components/icons'
import { act, saved } from '../../components/toast'
import { Badge, PageHead } from '../../components/ui'
import { api } from '../../lib/api'
import type { LeadStage } from '../../lib/types'

const KINDS = { open: 'In progress', won: 'Joined', lost: 'Lost' }

export default function StagesPage() {
  const [edit, setEdit] = useState<LeadStage | 'new' | null>(null)
  const old = edit === 'new' ? null : edit
  const move = (s: LeadStage, up: boolean) => act(() => api.post(`/lead-stages/${s.id}/move/`, { up }), 'Order saved')
  return (
    <>
      <PageHead title="Stages" note="The steps a lead goes through. Name and order them the way your academy works.">
        <button type="button" className="btn-main" onClick={() => setEdit('new')}>
          <Icon name="plus" /> Add stage
        </button>
      </PageHead>
      <DataList<LeadStage>
        url="/lead-stages/"
        columns={[
          { head: 'Stage', cell: (s) => <span className="font-medium">{s.name}</span> },
          { head: 'Means', cell: (s) => <Badge value={s.kind}>{KINDS[s.kind]}</Badge> },
          { head: 'Leads', cell: (s) => s.leads },
          {
            head: 'Actions',
            right: true,
            cell: (s) => (
              <span className="inline-flex flex-wrap gap-4">
                {s.kind === 'open' && (
                  <>
                    <button type="button" className="link" aria-label={`Move ${s.name} up`} onClick={() => move(s, true)}>
                      Up
                    </button>
                    <button type="button" className="link" aria-label={`Move ${s.name} down`} onClick={() => move(s, false)}>
                      Down
                    </button>
                  </>
                )}
                <button type="button" className="link" onClick={() => setEdit(s)}>
                  Rename
                </button>
                {s.kind === 'open' && s.leads === 0 && (
                  <button type="button" className="font-medium text-bad hover:underline" onClick={() => act(() => api.delete(`/lead-stages/${s.id}/`), 'Stage deleted')}>
                    Delete
                  </button>
                )}
              </span>
            ),
          },
        ]}
        empty="No stages."
      />
      {edit && (
        <FormModal
          title={old ? `Rename ${old.name}` : 'Add stage'}
          submit="Save"
          onClose={() => setEdit(null)}
          values={{ name: old?.name ?? '' }}
          fields={[{ name: 'name', label: 'Name', required: true }]}
          onSubmit={async (data) => {
            await (old ? api.patch(`/lead-stages/${old.id}/`, data) : api.post('/lead-stages/', data))
            setEdit(null)
            await saved('Stage saved')
          }}
        />
      )}
    </>
  )
}
