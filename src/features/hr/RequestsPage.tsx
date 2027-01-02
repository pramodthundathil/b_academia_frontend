import { DataList, type Column } from '../../components/DataList'
import { FormModal, type Field } from '../../components/Form'
import { saved } from '../../components/toast'
import { Badge, PageHead } from '../../components/ui'
import { api } from '../../lib/api'
import { useNew } from '../../lib/hooks'
import { useApi } from '../../lib/query'
import { ATTENDANCE, day, DETAILS, employeeChoice, GENDERS, REQUESTS } from './options'
import { Actions, AddButton, Decide, Person, Press, Steps, useAsk } from './parts'
import type { StaffRequest } from './types'

const columns: Column<StaffRequest>[] = [
  { head: 'Request', cell: (r) => <><p className="font-medium">{r.kind_label}</p><p className="text-xs text-ink-2">{r.summary}</p></> },
  { head: 'Reason', cell: (r) => r.reason || '–' },
  { head: 'Sent', cell: (r) => day(r.created_at.slice(0, 10)) },
  { head: 'Status', cell: (r) => <><Badge value={r.status}>{r.status === 'requested' ? 'Waiting' : undefined}</Badge><Steps of={r.approval} /></> },
]

/** What the staff asked for, besides leave and expenses. */
export default function RequestsPage() {
  const [ask, asked] = useAsk()
  return (
    <>
      <PageHead title="Requests" note="Loans, overtime, corrections, changes of details and resignations." />
      <DataList<StaffRequest>
        url="/hr/requests/"
        search="Search name or reason"
        kpis={[
          { show: 'waiting', label: 'Waiting', icon: 'clock', tone: 'warn' },
          { show: 'approved', label: 'Approved', icon: 'check', tone: 'ok' },
          { show: 'declined', label: 'Declined', icon: 'close' },
        ]}
        filters={[{ name: 'kind', label: 'Kind', options: REQUESTS, isMenu: true }]}
        pickers={[{ name: 'employee', label: 'Employee', source: '/hr/employees/', option: employeeChoice }]}
        columns={[
          { head: 'Employee', cell: (r) => <Person name={r.employee} id={r.employee_id} /> },
          ...columns,
          { head: 'Actions', right: true, cell: (r) => r.approval && <Actions><Decide of={r.approval} name={r.employee} terms={r} about={<p>{r.summary} {r.reason}</p>} ask={ask} /></Actions> },
        ]}
        empty="No requests yet."
      />
      {asked}
    </>
  )
}

export function MyRequests() {
  const [adding, setAdding] = useNew()
  const [ask, asked] = useAsk()
  return (
    <>
      <PageHead title="My requests" note="Ask for an advance, overtime, a correction or a change of your details.">
        <AddButton onClick={() => setAdding(true)}>New request</AddButton>
      </PageHead>
      <DataList<StaffRequest>
        url="/my-hr/requests/"
        columns={[
          ...columns,
          { head: 'Actions', right: true, cell: (r) => r.status === 'requested' && <Press bad about={r.kind_label} onClick={() => ask({ title: 'Withdraw request?', submit: 'Withdraw', danger: true, url: `/my-hr/requests/${r.id}/withdraw/`, done: 'Request withdrawn', about: <p>{r.kind_label}: {r.summary}</p> })}>Withdraw</Press> },
        ]}
        empty="You have not asked for anything yet."
      />
      {asked}
      {adding && <RequestForm onClose={() => setAdding(false)} />}
    </>
  )
}

const REASON: Field = { name: 'reason', label: 'Reason', type: 'textarea', required: true }

function RequestForm({ onClose }: { onClose: () => void }) {
  const options = useApi<{ notice_ends: string; now: Record<string, string | null> }>('/my-hr/requests/options/').data
  const change = (name: string): Field => ({ name: `new_${name}`, label: DETAILS[name], ...(name === 'date_of_birth' ? { type: 'date' } : name === 'gender' ? { type: 'select', options: GENDERS } : name === 'address' ? { type: 'textarea' } : {}) })
  const asks: Record<string, Field[]> = {
    loan: [
      { name: 'amount', label: 'Amount', type: 'number', step: '0.01', min: 1, required: true },
      { name: 'months', label: 'Pay it back in how many months', type: 'number', step: '1', min: 1, required: true, help: '1 for an advance on your next salary.' },
      { name: 'day', label: 'Take it from my salary from', type: 'date', required: true },
      { ...REASON, required: false },
    ],
    overtime: [{ name: 'day', label: 'Day', type: 'date', required: true }, { name: 'hours', label: 'Extra hours', type: 'number', step: '0.25', min: 0.25, required: true }, REASON],
    attendance: [
      { name: 'day', label: 'Day', type: 'date', required: true },
      { name: 'status', label: 'I was', type: 'select', required: true, options: ATTENDANCE },
      { name: 'in_time', label: 'Came at', type: 'time' },
      { name: 'out_time', label: 'Went at', type: 'time' },
      REASON,
    ],
    profile: [...Object.keys(DETAILS).map(change), { ...REASON, required: false }],
    resignation: [{ name: 'day', label: 'My last working day', type: 'date', required: true, help: options && `The usual notice ends on ${day(options.notice_ends)}.` }, REASON],
    other: [{ name: 'topic', label: 'What about', required: true }, REASON],
  }
  return (
    <FormModal<Record<string, string>>
      title="New request"
      submit="Send request"
      onClose={onClose}
      values={{ months: '1' }}
      fields={(v) => [{ name: 'kind', label: 'Kind of request', type: 'select', required: true, options: REQUESTS }, ...(asks[v.kind] ?? [])]}
      onSubmit={async (data) => {
        const words = Object.entries(data).filter(([, v]) => v !== '' && v !== undefined)
        const changes = Object.fromEntries(words.filter(([k]) => k.startsWith('new_')).map(([k, v]) => [k.slice(4), v]))
        await api.post('/my-hr/requests/', { ...Object.fromEntries(words.filter(([k]) => !k.startsWith('new_'))), ...(data.kind === 'profile' && { changes }) })
        onClose()
        await saved('Request sent')
      }}
    >
      <p className="text-ink-2">You are told when someone decides. For leave and expenses use their own pages.</p>
    </FormModal>
  )
}
