import { DataList } from '../../components/DataList'
import { FormModal } from '../../components/Form'
import { saved } from '../../components/toast'
import { Badge, PageHead } from '../../components/ui'
import { api } from '../../lib/api'
import { namedChoice } from '../../lib/choices'
import { useNew } from '../../lib/hooks'
import { useCan } from '../../lib/session'
import { day, filled, roleField, todayBox, TYPES, workFields } from './options'
import { AddButton, Person } from './parts'
import type { Employee } from './types'

export default function EmployeesPage() {
  const can = useCan()
  const [adding, setAdding] = useNew()
  return (
    <>
      <PageHead title="Employees" note="Everyone who works at your academy: staff, trainers, and those who do not sign in.">
        {can('staff.create') && <AddButton onClick={() => setAdding(true)}>Add employee</AddButton>}
      </PageHead>
      <DataList<Employee>
        url="/hr/employees/"
        search="Search name, number, email or phone"
        kpis={[
          { show: 'working', label: 'Working here', icon: 'badge', tone: 'ok' },
          { show: 'joining', label: 'Joining soon', icon: 'plus' },
          { show: 'probation_ending', label: 'Probation ending', icon: 'clock', tone: 'warn' },
          { show: 'contract_ending', label: 'Contract ending', icon: 'file', tone: 'warn' },
          ...(can('salary.view') ? [{ show: 'no_salary', label: 'No salary set', icon: 'alert' as const, tone: 'warn' as const }] : []),
          { show: 'left', label: 'Left', icon: 'out' },
        ]}
        filters={[{ name: 'type', label: 'Employment', options: TYPES }]}
        pickers={[{ name: 'department', label: 'Department', source: '/hr/departments/', option: namedChoice }]}
        columns={[
          { head: 'Name', sort: 'name', cell: (e) => <Person name={e.name} id={e.id} note={[e.code, e.email || e.phone].filter(Boolean).join(' · ')} /> },
          { head: 'Job', cell: (e) => <><p>{e.job_title || '–'}</p><p className="text-xs text-ink-2">{e.department}</p></> },
          { head: 'Employment', cell: (e) => e.type_label },
          { head: 'Joined', sort: 'joined', cell: (e) => day(e.joined_on) },
          { head: 'Sign-in', cell: (e) => (e.left_on ? <Badge value="ended">Left {day(e.left_on)}</Badge> : e.account ? <><Badge value={e.account.status} /><p className="mt-1 text-xs text-ink-2">{e.account.role}</p></> : 'None') },
        ]}
        empty="No employees yet."
      />
      {adding && can('staff.create') && <AddEmployee onClose={() => setAdding(false)} />}
    </>
  )
}

function AddEmployee({ onClose }: { onClose: () => void }) {
  const mayGive = useCan()('role.view')
  return (
    <FormModal<Record<string, string>>
      title="Add employee"
      submit="Add employee"
      onClose={onClose}
      values={{ type: 'permanent', joined_on: todayBox() }}
      fields={(v) => [
        { name: 'full_name', label: 'Full name', required: true },
        ...(mayGive ? [{ ...roleField, label: 'Role, if they will sign in', none: 'Does not sign in', help: 'They are sent an invite by email.' }] : []),
        { name: 'email', label: 'Email', type: 'email', required: !!v.role },
        { name: 'phone', label: 'Phone', type: 'tel', help: 'With country code, for example +919876543210.' },
        { name: 'code', label: 'Employee number', help: 'Leave empty to get the next one.' },
        ...workFields,
      ]}
      onSubmit={async (data) => {
        const { email, phone, code, job_title, ...rest } = data
        await api.post('/hr/employees/', { ...filled(rest), email, phone, code, job_title })
        onClose()
        await saved(data.role ? `Invite sent to ${email}` : `${data.full_name} added`)
      }}
    />
  )
}
