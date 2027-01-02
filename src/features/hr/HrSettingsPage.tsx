import type { ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import type { Field } from '../../components/Form'
import { Form } from '../../components/Form'
import { act, saved } from '../../components/toast'
import { Loaded, PageHead } from '../../components/ui'
import { api } from '../../lib/api'
import { money } from '../../lib/format'
import { useApi } from '../../lib/query'
import { Tabs } from '../people/report'
import { ApprovalRules } from './ApprovalRules'
import { day, employeeChoice, hour, WEEK } from './options'
import { ACTIVE, inUse, NAME, SetUp } from './SetUp'
import type { Component, Department, ExpenseCategory, Holiday, HrSettings, LeaveType, LetterTemplate, Shift, TaskTemplate } from './types'

const TABS = [
  { key: '', label: 'Rules' },
  { key: 'approvals', label: 'Who approves' },
  { key: 'departments', label: 'Departments' },
  { key: 'pay', label: 'Parts of pay' },
  { key: 'leave', label: 'Kinds of leave' },
  { key: 'holidays', label: 'Holidays' },
  { key: 'shifts', label: 'Working hours' },
  { key: 'expenses', label: 'Kinds of expense' },
  { key: 'tasks', label: 'Joining and leaving' },
  { key: 'letters', label: 'Letters' },
]

export default function HrSettingsPage() {
  const now = useSearchParams()[0].get('tab') ?? ''
  return (
    <>
      <PageHead title="HR settings" />
      <Tabs name="HR settings" tabs={TABS} now={now} />
      {now === '' && <Rules />}
      {now === 'approvals' && <ApprovalRules />}
      {now === 'departments' && (
        <SetUp<Department>
          url="/hr/departments/" one="department" start={{}} also={['tab']} nullable={['head']} empty="No departments yet. They are optional."
          note="The head of a department can approve requests and set goals for its people."
          fields={(_, old) => [NAME, { name: 'head', label: 'Head', type: 'picker', source: '/hr/employees/?show=working', option: employeeChoice, shown: old?.head_name }]}
          columns={[{ head: 'Head', cell: (d) => d.head_name || '–' }, { head: 'People', right: true, cell: (d) => d.people }]}
        />
      )}
      {now === 'pay' && (
        <SetUp<Component>
          url="/hr/pay-components/" one="part of pay" also={['tab']} start={{ kind: 'earning', is_active: true }} empty="No parts yet."
          note="What a salary is made of. Mark the parts that count as wages: PF and gratuity use them."
          columns={[
            { head: 'Kind', cell: (c) => (c.kind === 'earning' ? 'Earning' : 'Deduction') },
            { head: 'Counts as', cell: (c) => (c.is_wage ? 'Wages' : { '': '–', tds: 'Income tax', pt: 'Professional tax' }[c.goes_to]) },
            { head: 'Status', cell: inUse },
          ]}
          fields={(v, old) => [
            NAME,
            ...(old ? [] : [{ name: 'kind', label: 'Kind', type: 'select', required: true, options: [{ value: 'earning', label: 'Earning' }, { value: 'deduction', label: 'Deduction' }] } as Field]),
            (old ? old.kind : v.kind) === 'deduction'
              ? { name: 'goes_to', label: 'It is a tax', type: 'select', options: [{ value: 'tds', label: 'Income tax (TDS)' }, { value: 'pt', label: 'Professional tax' }] }
              : { name: 'is_wage', label: 'Counts as wages, such as basic and DA', type: 'checkbox' },
            ACTIVE,
          ]}
        />
      )}
      {now === 'leave' && (
        <SetUp<LeaveType>
          url="/hr/leave-types/" one="kind of leave" also={['tab']} start={{ is_paid: true, days_a_year: '0', carry_most: '0', is_active: true }} empty="No kinds of leave yet."
          note="Someone who joins during the year gets their part of the days."
          columns={[
            { head: 'Paid', cell: (t) => (t.is_paid ? 'Yes' : 'No, taken off the pay') },
            { head: 'Days a year', right: true, cell: (t) => (t.is_paid ? Number(t.days_a_year) : '–') },
            { head: 'Carried over', right: true, cell: (t) => (t.is_paid ? `up to ${Number(t.carry_most)}` : '–') },
            { head: 'Paid out on leaving', cell: (t) => (t.pays_out ? 'Yes' : 'No') },
            { head: 'Status', cell: inUse },
          ]}
          fields={(v) => [
            NAME,
            { name: 'is_paid', label: 'Paid', type: 'checkbox' },
            ...(v.is_paid
              ? ([
                  { name: 'days_a_year', label: 'Days a year', type: 'number', step: '0.5', min: 0, required: true },
                  { name: 'carry_most', label: 'Most days carried over to the next year', type: 'number', step: '0.5', min: 0, required: true },
                  { name: 'pays_out', label: 'Days left are paid when someone leaves', type: 'checkbox' },
                ] as Field[])
              : []),
            ACTIVE,
          ]}
        />
      )}
      {now === 'holidays' && (
        <SetUp<Holiday>
          url="/hr/holidays/" one="holiday" also={['tab']} start={{}} empty="No holidays yet." note="Leave on a holiday is not counted."
          fields={[{ name: 'day', label: 'Day', type: 'date', required: true }, NAME]}
          columns={[{ head: 'Day', cell: (h) => day(h.day) }]}
        />
      )}
      {now === 'expenses' && (
        <SetUp<ExpenseCategory>
          url="/hr/expense-categories/" one="kind of expense" also={['tab']} start={{ is_active: true }} empty="No kinds yet."
          fields={[NAME, { name: 'most', label: 'Most for one claim', type: 'number', step: '0.01', min: 0.01 }, ACTIVE]}
          columns={[{ head: 'Most for one claim', right: true, cell: (c) => (c.most ? money(c.most) : 'No limit') }, { head: 'Status', cell: inUse }]}
        />
      )}
      {now === 'shifts' && (
        <SetUp<Shift>
          url="/hr/shifts/" one="working hours" start={{ grace: 10, is_flexible: false, is_active: true }} also={['tab']} empty="None yet."
          note="Set them for each employee on their own page. They show who came late or left early; that alone does not change anyone’s pay."
          columns={[
            { head: 'Hours', cell: (s) => `${hour(s.starts)} to ${hour(s.ends)}` },
            { head: 'Late after', right: true, cell: (s) => (s.is_flexible ? 'Never' : `${s.grace} min`) },
            { head: 'Status', cell: inUse },
          ]}
          fields={(v) => [
            NAME,
            { name: 'starts', label: 'From', type: 'time', required: true },
            { name: 'ends', label: 'To', type: 'time', required: true, help: 'Earlier than the start means the next morning.' },
            { name: 'is_flexible', label: 'Flexible: nobody is late', type: 'checkbox' },
            ...(v.is_flexible ? [] : [{ name: 'grace', label: 'Minutes before it counts as late', type: 'number', min: 0, step: '1', required: true } as Field]),
            ACTIVE,
          ]}
        />
      )}
      {now === 'tasks' && (
        <SetUp<TaskTemplate>
          url="/hr/task-templates/" one="task" start={{ when: 'joining', order: 0 }} also={['tab']} empty="None yet."
          note="Everyone who joins or leaves gets these to tick off."
          columns={[{ head: 'For', cell: (t) => (t.when === 'joining' ? 'Joining' : 'Leaving') }, { head: 'Order', right: true, cell: (t) => t.order }]}
          fields={[NAME, { name: 'when', label: 'For', type: 'select', required: true, options: [{ value: 'joining', label: 'Joining' }, { value: 'leaving', label: 'Leaving' }] }, { name: 'order', label: 'Place in the list', type: 'number', min: 0, step: '1', required: true }]}
        />
      )}
      {now === 'letters' && (
        <SetUp<LetterTemplate>
          url="/hr/letter-templates/" one="letter" start={{}} also={['tab']} empty="None yet."
          note="These words are filled in from the employee’s record: {name}, {code}, {job_title}, {department}, {employment}, {joined_on}, {confirmed_on}, {left_on}, {salary}, {academy}, {today}."
          columns={[]}
          fields={[NAME, { name: 'body', label: 'Letter', type: 'rich', required: true }]}
        />
      )}
    </>
  )
}

type Values = Record<string, unknown>

const MONTHS = Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: new Date(2026, i, 1).toLocaleDateString('en-IN', { month: 'long' }) }))
const rate = (name: string, label: string): Field => ({ name, label: `${label} (%)`, type: 'number', step: '0.01', min: 0, required: true })
const sum = (name: string, label: string, help?: string): Field => ({ name, label: `${label} (₹)`, type: 'number', step: '0.01', min: 0, required: true, help })

function Rules() {
  const save = async (data: Values) => {
    await api.patch('/hr/settings/', data)
    await saved('Settings saved')
  }
  return (
    <Loaded query={useApi<HrSettings>('/hr/settings/')}>
      {(s) => (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <Box title="Work and leave">
            <WeekOff value={s.week_off} />
            <Form<Values> values={{ leave_year_month: String(s.leave_year_month) }} submit="Save leave year" onSubmit={save} fields={[{ name: 'leave_year_month', label: 'The leave year begins in', type: 'select', required: true, options: MONTHS }]} />
          </Box>
          <Box title="Reminders, notice and overtime">
            <Form<Values>
              values={s}
              submit="Save"
              onSubmit={save}
              fields={[
                { name: 'remind_days', label: 'Remind about requests that wait, every … days', type: 'number', min: 0, step: '1', required: true, help: '0 is never.' },
                { name: 'notice_days', label: 'Usual notice before leaving, in days', type: 'number', min: 0, step: '1', required: true },
                { name: 'hours_a_day', label: 'Working hours a day', type: 'number', min: 1, step: '0.25', required: true },
                { name: 'overtime_times', label: 'An hour of overtime is paid how many times', type: 'number', min: 0, step: '0.25', required: true, help: 'The pay of an hour is the monthly wages ÷ 26 ÷ hours a day.' },
                { name: 'show_birthdays', label: 'Show birthdays and work anniversaries to everyone', type: 'checkbox' },
              ]}
            />
          </Box>
          <Box title="Check-in" note="People press a button when they come and go. Each is marked as present for that day.">
            <Form<Values>
              values={s}
              submit="Save check-in"
              onSubmit={save}
              fields={(v) => [
                { name: 'check_in_on', label: 'Our staff check in and out', type: 'checkbox' },
                ...(v.check_in_on ? [{ name: 'check_in_place', label: 'Also save where they are', type: 'checkbox', help: 'Their phone asks for their permission. Tell your staff first.' } as Field] : []),
              ]}
            />
          </Box>
          <Box title="Wages and gratuity" note="Basic and DA count as wages. If they are less than this part of the pay, this part counts.">
            <Form<Values> values={s} submit="Save" onSubmit={save} fields={[rate('wage_floor', 'Least part of the pay that is wages'), { name: 'gratuity_years', label: 'Years before gratuity is due', type: 'number', min: 0, step: '1', required: true }, sum('gratuity_most', 'Most gratuity')]} />
          </Box>
          <Box title="Provident fund (PF)" note="Each member is also marked on their own page.">
            <Form<Values>
              values={s}
              submit="Save PF"
              onSubmit={save}
              fields={(v) => [
                { name: 'pf_on', label: 'Our academy is registered with EPFO', type: 'checkbox' },
                ...(v.pf_on
                  ? [
                      { name: 'pf_code', label: 'Establishment code' },
                      rate('pf_rate', 'Share of employee, and of academy'),
                      rate('eps_rate', 'Of the academy’s share, to pension (EPS)'),
                      rate('edli_rate', 'Insurance (EDLI)'),
                      rate('pf_admin_rate', 'Administration'),
                      sum('pf_admin_minimum', 'Least administration for a month'),
                      sum('pf_ceiling', 'Wage limit'),
                    ]
                  : []),
              ]}
            />
          </Box>
          <Box title="State insurance (ESI)" note="Each member is also marked on their own page.">
            <Form<Values>
              values={s}
              submit="Save ESI"
              onSubmit={save}
              fields={(v) => [
                { name: 'esi_on', label: 'Our academy is registered with ESIC', type: 'checkbox' },
                ...(v.esi_on
                  ? [
                      { name: 'esi_code', label: 'Employer code' },
                      rate('esi_rate', 'Share of employee'),
                      rate('esi_employer_rate', 'Share of academy'),
                      sum('esi_ceiling', 'Wage limit'),
                      sum('esi_free_daily_wage', 'Employee pays nothing up to this wage a day'),
                    ]
                  : []),
              ]}
            />
          </Box>
          <p className="text-ink-2 lg:col-span-2">The rates are those known on 2 January 2027. Ask your accountant to confirm them, and change them here when the law changes. Payslips already approved stay as they are.</p>
        </div>
      )}
    </Loaded>
  )
}

const Box = ({ title, note, children }: { title: string; note?: string; children: ReactNode }) => (
  <section className="card space-y-5">
    <div>
      <h2 className="text-base">{title}</h2>
      {note && <p className="text-ink-2">{note}</p>}
    </div>
    {children}
  </section>
)

/** Saved as soon as one is pressed. */
function WeekOff({ value }: { value: number[] }) {
  return (
    <fieldset>
      <legend className="mb-1.5 font-medium">Days off every week</legend>
      <div className="flex flex-wrap gap-x-5 gap-y-2">
        {WEEK.map((name, i) => (
          <label key={name} className="flex items-center gap-2">
            <input type="checkbox" className="size-4 accent-violet" checked={value.includes(i)} onChange={(e) => act(() => api.patch('/hr/settings/', { week_off: e.target.checked ? [...value, i] : value.filter((d) => d !== i) }), 'Days off saved')} />
            {name}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
