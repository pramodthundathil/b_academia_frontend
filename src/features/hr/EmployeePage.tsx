import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { Avatar } from '../../components/Brand'
import { DataList } from '../../components/DataList'
import type { Field } from '../../components/Form'
import { FormModal } from '../../components/Form'
import { act, saved } from '../../components/toast'
import { Badge, Crumb, Details, Loaded, PageHead, Panel } from '../../components/ui'
import { api } from '../../lib/api'
import { namedChoice } from '../../lib/choices'
import { money } from '../../lib/format'
import { useApi } from '../../lib/query'
import { useCan } from '../../lib/session'
import type { Page } from '../../lib/types'
import { Tabs } from '../people/report'
import { Calendar } from './Calendar'
import { DocumentList } from './DocumentsPage'
import { GratuityStatus } from './GratuityPage'
import { day, EXITS, GENDERS, nulls, privateItems, roleField, todayBox, workFields } from './options'
import { Actions, AddButton, Balances, LeaveActions, leaveColumns, LeaveForm, PayoutActions, PayoutNote, payslipColumns, salaryColumns, useAsk } from './parts'
import { SalaryForm } from './SalaryForm'
import { TaskList } from './TaskList'
import type { Account, Employee, Gratuity, JobChange, LeaveRequest, PayslipRow, Private, Salary } from './types'

const TABS: { key: string; label: string; permission?: string }[] = [
  { key: '', label: 'Details' },
  { key: 'salary', label: 'Salary', permission: 'salary.view' },
  { key: 'leave', label: 'Leave', permission: 'staff_leave.view' },
  { key: 'documents', label: 'Documents', permission: 'employee.view_private' },
  { key: 'payslips', label: 'Payslips', permission: 'payroll.view' },
  { key: 'gratuity', label: 'Gratuity', permission: 'salary.view' },
  { key: 'attendance', label: 'Attendance', permission: 'staff_attendance.manage' },
  { key: 'tasks', label: 'To do' },
  { key: 'history', label: 'History' },
]

export default function EmployeePage() {
  const { id } = useParams()
  const can = useCan()
  const [params] = useSearchParams()
  const [open, setOpen] = useState<'edit' | 'exit' | null>(null)
  const query = useApi<Employee>(`/hr/employees/${id}/`)
  const tabs = TABS.filter((t) => !t.permission || can(t.permission))
  const now = tabs.find((t) => t.key === params.get('tab'))?.key ?? ''
  const close = () => setOpen(null)
  const [ask, asked] = useAsk()
  return (
    <Loaded query={query}>
      {(e) => (
        <>
          <Crumb to="/hr/employees">Employees</Crumb>
          <PageHead
            title={
              <span className="flex flex-wrap items-center gap-4">
                <Avatar name={e.name} className="size-14 text-lg" />
                <span className="min-w-0 break-words">{e.name}</span>
                {e.left_on && <Badge value="ended">{e.left_on < todayBox() ? 'Left' : 'Last day'} {day(e.left_on)}</Badge>}
              </span>
            }
            note={[e.code, e.job_title, e.department].filter(Boolean).join(' · ')}
          >
            {can('staff.update') && e.type === 'probation' && !e.confirmed_on && !e.left_on && (
              <button type="button" className="btn-plain" onClick={() => ask({ title: `Confirm ${e.name}?`, submit: 'Confirm', url: `/hr/employees/${e.id}/confirm/`, done: 'Confirmed', values: { day: todayBox() }, fields: [{ name: 'day', label: 'Confirmed from', type: 'date', required: true }], about: <p>Their probation is over and they become permanent. To give them more time, edit the day it ends.</p> })}>
                Confirm
              </button>
            )}
            {can('payroll.pay') && e.left_on && <Link to={`/hr/leaving/${e.id}`} className="btn-plain">Final settlement</Link>}
            {can('staff.suspend') &&
              (e.left_on ? (
                <button type="button" className="btn-plain" onClick={() => act(() => api.post(`/hr/employees/${e.id}/undo-exit/`), 'They work here again')}>
                  Undo leaving
                </button>
              ) : (
                <button type="button" className="btn-plain" onClick={() => setOpen('exit')}>
                  Record leaving
                </button>
              ))}
            {can('staff.update') && (
              <button type="button" className="btn-main" onClick={() => setOpen('edit')}>
                Edit
              </button>
            )}
          </PageHead>
          {tabs.length > 1 && <Tabs name="About this employee" tabs={tabs} now={now} />}
          {now === '' && <About employee={e} />}
          {now === 'salary' && <Salaries employee={e} />}
          {now === 'leave' && <Leave employee={e} />}
          {now === 'documents' && <DocumentList employee={e.id} />}
          {now === 'payslips' && (
            <DataList<PayslipRow> url="/hr/payslips/" fixed={{ employee: e.id }} also={['tab']} columns={payslipColumns('/hr/payslips')} empty="No payslips yet." />
          )}
          {now === 'gratuity' && <GratuityTab employee={e} />}
          {now === 'attendance' && <Calendar url={`/hr/employees/${e.id}/attendance/`} />}
          {now === 'tasks' && <div className="grid items-start gap-6 lg:grid-cols-2"><TaskList employee={e.id} when="joining" />{e.left_on && <TaskList employee={e.id} when="leaving" />}</div>}
          {now === 'history' && <History employee={e.id} />}
          {asked}
          {open === 'edit' && <Edit employee={e} onClose={close} />}
          {open === 'exit' && (
            <FormModal<Record<string, string | boolean>>
              title={`${e.name} is leaving`}
              submit="Save last day"
              danger
              onClose={close}
              values={{ left_on: todayBox(), suspend: false }}
              fields={(v) => [
                { name: 'left_on', label: 'Last working day', type: 'date', required: true },
                { name: 'exit_reason', label: 'Reason', type: 'select', required: true, options: EXITS },
                { name: 'exit_note', label: 'Note', type: 'textarea' },
                // Before then they still need it.
                ...(e.account?.status === 'active' && String(v.left_on) <= todayBox() ? [{ name: 'suspend', label: 'Stop their sign-in now', type: 'checkbox' as const }] : []),
              ]}
              onSubmit={async (data) => {
                await api.post(`/hr/employees/${e.id}/exit/`, data)
                close()
                await saved('Last day saved')
              }}
            >
              <p className="text-ink-2">They are paid up to this day. Their records stay here.</p>
            </FormModal>
          )}
        </>
      )}
    </Loaded>
  )
}

function Edit({ employee: e, onClose }: { employee: Employee; onClose: () => void }) {
  const shown: Record<string, string> = { department: e.department, manager: e.manager, shift: e.shift }
  return (
    <FormModal<Record<string, string | null>>
      title="Edit details"
      submit="Save"
      onClose={onClose}
      values={{
        full_name: e.name, email: e.email, phone: e.phone ?? '', code: e.code, job_title: e.job_title, department: e.department_id ?? '', type: e.type,
        joined_on: e.joined_on, contract_ends_on: e.contract_ends_on ?? '', probation_ends_on: e.probation_ends_on ?? '', manager: e.manager_id ?? '', shift: e.shift_id ?? '',
      }}
      fields={[
        { name: 'full_name', label: 'Full name', required: true },
        // The address they sign in with is theirs to change.
        ...(e.account ? [] : [{ name: 'email', label: 'Email', type: 'email' } as Field]),
        { name: 'phone', label: 'Phone', type: 'tel' },
        { name: 'code', label: 'Employee number', required: true },
        ...workFields.map((f) => ({ ...f, shown: shown[f.name] })),
      ]}
      onSubmit={async (data) => {
        await api.patch(`/hr/employees/${e.id}/`, nulls(data, 'department', 'manager', 'shift', 'contract_ends_on', 'probation_ends_on'))
        onClose()
        await saved('Saved')
      }}
    />
  )
}

/** New departments, jobs and managers. Salaries have a list of their own. */
const History = ({ employee }: { employee: string }) => (
  <DataList<JobChange>
    url="/hr/history/"
    fixed={{ employee }}
    also={['tab']}
    columns={[
      { head: 'Day', cell: (c) => day(c.day) },
      { head: 'What', cell: (c) => <span className="font-medium">{c.what}</span> },
      { head: 'Before', cell: (c) => c.old || '–' },
      { head: 'After', cell: (c) => c.new || '–' },
      { head: 'By', cell: (c) => c.by || '–' },
    ]}
    empty="Nothing has changed yet."
  />
)

// --- details ------------------------------------------------------------------------------
function About({ employee: e }: { employee: Employee }) {
  const can = useCan()
  return (
    <div className="space-y-6">
      <div className="card">
        <Details
          items={[
            ['Email', e.email],
            ['Phone', e.phone],
            ['Employment', e.type_label],
            ['Reports to', e.manager],
            ['Working hours', e.shift],
            ['Joined', day(e.joined_on)],
            ...(e.type === 'probation' || e.probation_ends_on ? ([['Probation ends', day(e.probation_ends_on)]] as [string, string][]) : []),
            ...(e.confirmed_on ? ([['Confirmed', day(e.confirmed_on)]] as [string, string][]) : []),
            ['Contract ends', day(e.contract_ends_on)],
            ...(e.left_on ? ([['Last day', day(e.left_on)], ['Reason', e.exit_label], ['Note', e.exit_note]] as [string, string][]) : []),
          ]}
        />
      </div>
      <SignIn employee={e} />
      {can('employee.view_private') && <PrivateDetails employee={e} />}
    </div>
  )
}

function SignIn({ employee: e }: { employee: Employee }) {
  const can = useCan()
  const [open, setOpen] = useState<'give' | 'role' | null>(null)
  const a = e.account
  return (
    <Panel
      title="Sign-in"
      icon="lock"
      action={
        a ? <AccountActions account={a} name={e.name} onRole={() => setOpen('role')} /> : can('staff.create') && can('role.view') && !e.left_on && (
          <button type="button" className="link" onClick={() => setOpen('give')}>
            Let them sign in
          </button>
        )
      }
    >
      <div className="p-5">{a ? <Details items={[['Status', <Badge key="status" value={a.status} />], ['Role', a.role]]} /> : <p className="text-ink-2">They do not sign in, so they cannot see their own payslips or ask for leave.</p>}</div>
      {open === 'give' && (
        <FormModal<{ email: string; role: string }>
          title={`Let ${e.name} sign in`}
          submit="Send invite"
          onClose={() => setOpen(null)}
          values={{ email: e.email }}
          fields={[
            { name: 'email', label: 'Email', type: 'email', required: true },
            { ...roleField, required: true },
          ]}
          onSubmit={async (data) => {
            await api.post(`/hr/employees/${e.id}/access/`, data)
            setOpen(null)
            await saved(`Invite sent to ${data.email}`)
          }}
        />
      )}
      {open === 'role' && a && (
        <FormModal<{ role: string }>
          title="Change role"
          submit="Change role"
          onClose={() => setOpen(null)}
          values={{ role: a.role_id }}
          fields={[{ name: 'role', label: 'Role', type: 'picker', required: true, source: '/roles/?for=staff', option: namedChoice, shown: a.role }]}
          onSubmit={async (data) => {
            await api.post(`/staff/${a.id}/assign-role/`, data)
            setOpen(null)
            await saved('Role changed')
          }}
        />
      )}
    </Panel>
  )
}

function AccountActions({ account: a, name, onRole }: { account: Account; name: string; onRole: () => void }) {
  const can = useCan()
  const [ask, asked] = useAsk()
  const url = `/${a.kind === 'trainer' ? 'trainers' : 'staff'}/${a.id}`
  return (
    <span className="inline-flex flex-wrap justify-end gap-x-4 gap-y-1">
      {a.status === 'invited' && can(`${a.kind}.create`) && (
        <button type="button" className="link" onClick={() => act(() => api.post(`${url}/resend-invite/`), 'Invite sent again')}>
          Resend invite
        </button>
      )}
      {a.kind === 'staff' && can('role.assign') && can('role.view') && (
        <button type="button" className="link" onClick={onRole}>
          Change role
        </button>
      )}
      {a.status === 'active' && can(`${a.kind}.suspend`) && (
        <button
          type="button"
          className="font-medium text-bad hover:underline"
          onClick={() => ask({ title: `Suspend ${name}?`, submit: 'Suspend', danger: true, url: `${url}/suspend/`, done: `${name} is suspended`, about: <p>They are signed out at once and cannot sign in again until you activate them.</p> })}
        >
          Suspend
        </button>
      )}
      {a.status === 'suspended' && can(`${a.kind}.suspend`) && (
        <button type="button" className="link" onClick={() => act(() => api.post(`${url}/activate/`), `${name} can sign in again`)}>
          Activate
        </button>
      )}
      {asked}
    </span>
  )
}

function PrivateDetails({ employee: e }: { employee: Employee }) {
  const can = useCan()
  const [editing, setEditing] = useState(false)
  const url = `/hr/employees/${e.id}/private/`
  const query = useApi<Private>(url)
  return (
    <Panel
      title="Personal, bank, PF and ESI"
      icon="user"
      action={can('employee.manage_private') && query.data && (
        <button type="button" className="link" onClick={() => setEditing(true)}>
          Edit<span className="sr-only"> personal, bank, PF and ESI</span>
        </button>
      )}
    >
      <div className="p-5">
        <Loaded query={query}>{(p) => <Details items={privateItems(p)} />}</Loaded>
      </div>
      {editing && query.data && (
        <FormModal<Private>
          title="Personal, bank, PF and ESI"
          submit="Save"
          onClose={() => setEditing(false)}
          values={{ ...query.data, date_of_birth: query.data.date_of_birth ?? '' }}
          fields={(v) => [
            { name: 'date_of_birth', label: 'Date of birth', type: 'date' },
            { name: 'gender', label: 'Gender', type: 'select', options: GENDERS },
            { name: 'address', label: 'Address', type: 'textarea' },
            { name: 'emergency_name', label: 'Person to call in an emergency' },
            { name: 'emergency_phone', label: 'Their phone', type: 'tel' },
            { name: 'pan', label: 'PAN' },
            { name: 'aadhaar_last4', label: 'Aadhaar, last 4 digits', help: 'The whole number is never stored here.' },
            { name: 'bank_name', label: 'Bank' },
            { name: 'bank_account', label: 'Account number' },
            { name: 'bank_ifsc', label: 'IFSC' },
            { name: 'pf_member', label: 'In the provident fund (PF)', type: 'checkbox' },
            ...(v.pf_member
              ? ([
                  { name: 'uan', label: 'UAN' },
                  { name: 'eps_member', label: 'In the pension scheme (EPS)', type: 'checkbox' },
                  { name: 'pf_on_full_wage', label: 'PF on the whole wage, also above the limit', type: 'checkbox' },
                ] as Field[])
              : []),
            { name: 'esi_member', label: 'In ESI', type: 'checkbox' },
            ...(v.esi_member ? [{ name: 'esi_number', label: 'ESI number' } as Field] : []),
          ]}
          onSubmit={async (data) => {
            await api.patch(url, { ...data, date_of_birth: data.date_of_birth || null })
            setEditing(false)
            await saved('Saved')
          }}
        />
      )}
    </Panel>
  )
}

// --- salary -------------------------------------------------------------------------------
function Salaries({ employee: e }: { employee: Employee }) {
  const can = useCan()
  const [setting, setSetting] = useState(false)
  const url = `/hr/employees/${e.id}/salaries/`
  // The newest comes first. It is what a change starts from.
  const latest = useApi<Page<Salary>>(url)
  return (
    <>
      <DataList<Salary>
        url={url}
        action={can('salary.manage') && latest.data && <AddButton onClick={() => setSetting(true)}>{latest.data.count ? 'Change salary' : 'Set salary'}</AddButton>}
        columns={[
          ...salaryColumns,
          { head: 'Set by', cell: (s) => s.by || '–' },
        ]}
        empty="No salary yet. Without one they are left out of payroll."
      />
      {setting && <SalaryForm employee={e} now={latest.data?.results[0]} onClose={() => setSetting(false)} />}
    </>
  )
}

// --- leave --------------------------------------------------------------------------------
function Leave({ employee: e }: { employee: Employee }) {
  const can = useCan()
  const [open, setOpen] = useState<'add' | 'adjust' | null>(null)
  const [ask, asked] = useAsk()
  const url = `/hr/employees/${e.id}/leave-balances/`
  const close = () => setOpen(null)
  return (
    <>
      <Balances
        url={url}
        action={can('staff_leave.decide') && (
          <button type="button" className="link" onClick={() => setOpen('adjust')}>
            Add or take days
          </button>
        )}
      />
      <DataList<LeaveRequest>
        url="/hr/leave/"
        fixed={{ employee: e.id }}
        also={['tab']}
        action={can('staff_leave.decide') && <AddButton onClick={() => setOpen('add')}>Enter leave</AddButton>}
        columns={[...leaveColumns, { head: 'Actions', right: true, cell: (r) => <LeaveActions row={r} ask={ask} /> }]}
        empty="No leave yet."
      />
      {asked}
      {open === 'add' && <LeaveForm forHr employee={e.id} onClose={close} />}
      {open === 'adjust' && (
        <FormModal
          title="Add or take days"
          submit="Save"
          onClose={close}
          fields={[
            { name: 'type', label: 'Leave', type: 'picker', required: true, source: '/hr/leave-types/?active=1', option: namedChoice },
            { name: 'days', label: 'Days', type: 'number', step: '0.5', required: true, help: 'With a minus to take days away, such as -1.5.' },
            { name: 'note', label: 'Reason', required: true, help: 'For example: worked on a holiday.' },
          ]}
          onSubmit={async (data) => {
            await api.post(url, data)
            close()
            await saved('Leave balance changed')
          }}
        />
      )}
    </>
  )
}

const isSent = (g: Gratuity) => g.payout?.status === 'waiting' || g.payout?.status === 'approved'

// --- gratuity -----------------------------------------------------------------------------
function GratuityTab({ employee: e }: { employee: Employee }) {
  const can = useCan()
  const [ask, asked] = useAsk()
  const url = `/hr/employees/${e.id}/gratuity/`
  return (
    <Loaded query={useApi<Gratuity>(url)}>
      {(g) => (
        <Panel
          title="Gratuity"
          icon="award"
          action={can('payroll.pay') && g.left_on && g.is_due && !g.paid && !isSent(g) && (
            <button
              type="button"
              className="link"
              onClick={() =>
                ask({
                  title: 'Send gratuity to Accounts', submit: 'Send to Accounts', url, done: 'Sent to Accounts', values: { amount: g.amount },
                  fields: [{ name: 'amount', label: 'Amount', type: 'number', step: '0.01', min: 0.01, required: true }, { name: 'note', label: 'Note', help: 'Say why, when it is another amount.' }],
                  about: <p className="text-ink-2">Accounts approves it and pays it. Leave it out here when the final settlement pays it.</p>,
                })
              }
            >
              Send to Accounts
            </button>
          )}
        >
          <div className="space-y-5 p-5">
            {!g.paid && g.payout && <div className="flex flex-wrap justify-between gap-3"><PayoutNote of={g.payout} /><Actions><PayoutActions of={g.payout} name={e.name} ask={ask} /></Actions></div>}
            <Details
              items={[
                ['Status', <GratuityStatus key="status" of={g} />],
                [g.paid ? 'Paid' : g.left_on ? 'Gratuity' : 'If they left today', money(g.paid?.amount ?? g.amount)],
                ['Monthly wages', money(g.paid?.wages ?? g.wages)],
                ['Years that count', String(Number(g.paid?.years ?? g.years))],
                ...(g.paid ? ([['How', [g.paid.method_label, g.paid.reference].filter(Boolean).join(', ')], ['Note', g.paid.note]] as [string, string][]) : []),
              ]}
            />
            <p className="text-ink-2">Monthly wages × 15 ÷ 26 × years. Wages are basic and DA, or at least half of the pay. Without a salary there is nothing to work it out from.</p>
          </div>
          {asked}
        </Panel>
      )}
    </Loaded>
  )
}
