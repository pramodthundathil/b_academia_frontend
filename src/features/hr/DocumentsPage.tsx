import { useState } from 'react'
import { DataList } from '../../components/DataList'
import { act } from '../../components/toast'
import { PageHead } from '../../components/ui'
import { api } from '../../lib/api'
import { date } from '../../lib/format'
import { useCan } from '../../lib/session'
import { DOCUMENTS, employeeChoice } from './options'
import { AddButton, DocumentForm, documentColumns, Person, Press } from './parts'
import type { EmployeeDocument } from './types'

/** All documents, or with `employee` those of one person. */
export function DocumentList({ employee }: { employee?: string }) {
  const can = useCan()
  const [adding, setAdding] = useState(false)
  return (
    <>
      <DataList<EmployeeDocument>
        url="/hr/documents/"
        fixed={employee ? { employee } : undefined}
        also={employee ? ['tab'] : []}
        search={employee ? undefined : 'Search name or title'}
        kpis={employee ? undefined : [
          { show: '', label: 'Documents', icon: 'folder' },
          { show: 'expiring', label: 'Expiring in 30 days', icon: 'clock', tone: 'warn' },
          { show: 'expired', label: 'Expired', icon: 'alert', tone: 'bad' },
        ]}
        filters={[{ name: 'kind', label: 'Kind', options: DOCUMENTS }]}
        pickers={employee ? [] : [{ name: 'employee', label: 'Employee', source: '/hr/employees/', option: employeeChoice }]}
        action={can('employee.manage_private') && <AddButton onClick={() => setAdding(true)}>Add document</AddButton>}
        columns={[
          ...(employee ? [] : [{ head: 'Employee', cell: (d: EmployeeDocument) => <Person name={d.employee} id={d.employee_id} /> }]),
          ...documentColumns,
          { head: 'Added', sort: 'added', cell: (d) => <><p>{date(d.created_at)}</p><p className="text-xs text-ink-2">{d.added_by}</p></> },
          ...(can('employee.manage_private') ? [{ head: 'Actions', right: true, cell: (d: EmployeeDocument) => <Remove document={d} /> }] : []),
        ]}
        empty="No documents yet."
      />
      {adding && <DocumentForm employee={employee} onClose={() => setAdding(false)} />}
    </>
  )
}

/** Asks once more, because a file cannot be brought back. */
function Remove({ document: d }: { document: EmployeeDocument }) {
  const [sure, setSure] = useState(false)
  const name = d.title || d.kind_label
  return sure ? (
    <Press bad about={name} onClick={() => act(() => api.delete(`/hr/documents/${d.id}/`), 'Document deleted')}>Delete for good</Press>
  ) : (
    <Press bad about={name} onClick={() => setSure(true)}>Delete</Press>
  )
}

export default function DocumentsPage() {
  return (
    <>
      <PageHead title="Documents" note="The papers of every employee. Each person can see their own." />
      <DocumentList />
    </>
  )
}
