import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { DataList, type Column } from '../../components/DataList'
import { FormModal } from '../../components/Form'
import { saved } from '../../components/toast'
import { Badge, Details, Loaded, Modal, PageHead } from '../../components/ui'
import { api } from '../../lib/api'
import { money } from '../../lib/format'
import { useNew } from '../../lib/hooks'
import { useApi } from '../../lib/query'
import { useCan } from '../../lib/session'
import { Tabs } from '../people/report'
import { day, employeeChoice, employeeField, likelyMonth, monthName, payFields, todayBox } from './options'
import { Actions, AddButton, Person, PayoutActions, PayoutNote, Press, useAsk } from './parts'
import { People, usePeople } from './People'
import type { Extra, Loan, LoanFull } from './types'

const AMOUNT = { name: 'amount', label: 'Amount', type: 'number' as const, step: '0.01', min: 0.01, required: true }

const loanColumns: Column<Loan>[] = [
  { head: 'Amount', sort: 'amount', right: true, cell: (l) => <span className="font-medium">{money(l.amount)}</span> },
  { head: 'Each month', right: true, cell: (l) => <><p>{money(l.instalment)}</p><p className="text-xs text-ink-2">from {monthName(l.starts_on)}</p></> },
  { head: 'Left to pay', right: true, cell: (l) => money(l.left) },
  { head: 'Status', cell: (l) => (l.paid_on ? <Badge value={Number(l.left) ? 'open' : 'paid'}>{Number(l.left) ? 'Being paid back' : 'Paid back'}</Badge> : <><Badge value="pending">To be given</Badge><PayoutNote of={l.payout} /></>) },
]

export default function LoansPage() {
  const can = useCan()
  const tabs = [...(can('loan.view') ? [{ key: '', label: 'Advances and loans' }] : []), ...(can('payroll.view') ? [{ key: 'extra', label: 'Bonus and extra pay' }] : [])]
  const wanted = useSearchParams()[0].get('tab') ?? ''
  const now = tabs.find((t) => t.key === wanted)?.key ?? tabs[0].key
  return (
    <>
      <PageHead title="Loans and extra pay" note="Payroll takes instalments and adds extra pay by itself." />
      {tabs.length > 1 && <Tabs name="Loans and extra pay" tabs={tabs} now={now} />}
      {now === '' ? <Loans /> : <Extras />}
    </>
  )
}

function Loans() {
  const can = useCan()
  const [adding, setAdding] = useNew()
  const [open, setOpen] = useState<Loan | null>(null)
  const [ask, asked] = useAsk()
  const manage = can('loan.manage')
  return (
    <>
      <DataList<Loan>
        url="/hr/loans/"
        search="Search name"
        kpis={[
          { show: 'to_give', label: 'To be given', icon: 'clock', tone: 'warn' },
          { show: 'open', label: 'Being paid back', icon: 'wallet' },
          { show: 'closed', label: 'Paid back', icon: 'check', tone: 'ok' },
        ]}
        pickers={[{ name: 'employee', label: 'Employee', source: '/hr/employees/', option: employeeChoice }]}
        action={manage && <AddButton onClick={() => setAdding(true)}>Give a loan</AddButton>}
        columns={[
          { head: 'Employee', cell: (l) => <Person name={l.employee} id={l.employee_id} note={l.note} /> },
          ...loanColumns,
          {
            head: 'Actions',
            right: true,
            cell: (l) => {
              const url = `/hr/loans/${l.id}`
              const about = <p>{l.employee}: {money(l.amount)}.</p>
              return (
                <Actions>
                  {manage && !l.paid_on && (
                    <>
                      <PayoutActions of={l.payout} name={l.employee} ask={ask} />
                      <Press bad about={l.employee} onClick={() => ask({ title: 'Delete loan?', submit: 'Delete', danger: true, url: `${url}/`, how: 'delete', done: 'Loan deleted', about })}>Delete</Press>
                    </>
                  )}
                  {manage && l.paid_on && Number(l.left) > 0 && (
                    <>
                      <Press about={l.employee} onClick={() => ask({ title: 'Paid back by hand', submit: 'Save', url: `${url}/pay-back/`, done: 'Payment saved', values: { amount: l.left, paid_on: todayBox() }, fields: [AMOUNT, ...payFields], about: <p>Only for money they gave back themselves, not for what payroll takes.</p> })}>Paid back</Press>
                      <Press about={l.employee} onClick={() => ask({ title: 'Change instalments', submit: 'Save', url: `${url}/change/`, done: 'Instalments changed', values: { instalment: l.instalment, starts_on: l.starts_on }, fields: [{ ...AMOUNT, name: 'instalment', label: 'Each month' }, { name: 'starts_on', label: 'From the month of', type: 'date', required: true, help: 'A later month makes a pause.' }], about })}>Change</Press>
                    </>
                  )}
                  <Press about={l.employee} onClick={() => setOpen(l)}>History</Press>
                </Actions>
              )
            },
          },
        ]}
        empty="No advances or loans yet."
      />
      {asked}
      {open && <LoanHistory url={`/hr/loans/${open.id}/`} onClose={() => setOpen(null)} />}
      {adding && manage && (
        <FormModal
          title="Give a loan"
          submit="Save loan"
          onClose={() => setAdding(false)}
          values={{ months: 1, starts_on: `${todayBox().slice(0, 7)}-01` }}
          fields={[
            employeeField,
            AMOUNT,
            { name: 'months', label: 'Paid back in how many months', type: 'number', step: '1', min: 1, required: true, help: '1 for an advance on the next salary.' },
            { name: 'starts_on', label: 'First taken from the salary of', type: 'date', required: true },
            { name: 'note', label: 'Note' },
          ]}
          onSubmit={async (data) => {
            await api.post('/hr/loans/', data)
            setAdding(false)
            await saved('Loan saved')
          }}
        >
          <p className="text-ink-2">Loans have no interest. Accounts approves it and sends the money.</p>
        </FormModal>
      )}
    </>
  )
}

function LoanHistory({ url, onClose }: { url: string; onClose: () => void }) {
  return (
    <Modal title="Loan" onClose={onClose}>
      <Loaded query={useApi<LoanFull>(url)}>
        {(l) => (
          <div className="space-y-5">
            <Details items={[['Amount', money(l.amount)], ['Left to pay', money(l.left)], ['Given on', day(l.paid_on)], ['How', [l.method_label, l.reference].filter(Boolean).join(', ')]]} />
            {l.repayments.length ? (
              <ul className="divide-y divide-line border-t border-line">
                {l.repayments.map((r) => (
                  <li key={r.id} className="flex justify-between gap-4 py-3">
                    <span>{r.how}<span className="block text-xs text-ink-2">{day(r.day)}{r.reference && `, ${r.reference}`}</span></span>
                    <span className="tabular-nums">{money(r.amount)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-ink-2">Nothing is paid back yet.</p>
            )}
          </div>
        )}
      </Loaded>
    </Modal>
  )
}

function Extras() {
  const can = useCan()
  const [adding, setAdding] = useState(false)
  const [ask, asked] = useAsk()
  const people = usePeople()
  const close = () => {
    setAdding(false)
    people.clear()
  }
  return (
    <>
      <DataList<Extra>
        url="/hr/extras/"
        also={['tab']}
        search="Search name or what for"
        action={can('payroll.run') && <AddButton onClick={() => setAdding(true)}>Add extra pay</AddButton>}
        columns={[
          { head: 'Employee', cell: (x) => <Person name={x.employee} id={x.employee_id} /> },
          { head: 'Month', cell: (x) => monthName(x.month) },
          { head: 'What for', cell: (x) => x.name },
          { head: 'Amount', right: true, cell: (x) => <span className="font-medium">{x.kind === 'deduction' && '− '}{money(x.amount)}</span> },
          { head: 'Added by', cell: (x) => x.by || '–' },
          { head: 'Actions', right: true, cell: (x) => can('payroll.run') && <Press bad about={`${x.name}, ${x.employee}`} onClick={() => ask({ title: `Remove ${x.name}?`, submit: 'Remove', danger: true, url: `/hr/extras/${x.id}/`, how: 'delete', done: 'Removed', about: <p>{x.employee}, {monthName(x.month)}: {money(x.amount)}.</p> })}>Remove</Press> },
        ]}
        empty="Nothing extra yet. Approved overtime and arrears appear here too."
      />
      {asked}
      {adding && (
        <FormModal<Record<string, string>>
          title="Add extra pay"
          submit="Save"
          onClose={close}
          values={{ kind: 'earning', month: `${likelyMonth()}-01` }}
          fields={[
            { name: 'kind', label: 'Kind', type: 'select', required: true, options: [{ value: 'earning', label: 'Add to the salary' }, { value: 'deduction', label: 'Take off the salary' }] },
            { name: 'name', label: 'What for', required: true, help: 'For example: Onam bonus.' },
            { name: 'amount', label: 'Amount for each person', type: 'number', step: '0.01', min: 0.01, required: true },
            { name: 'month', label: 'With the salary of', type: 'date', required: true },
          ]}
          onSubmit={async (data) => {
            await api.post('/hr/extras/', { ...data, employees: people.need() })
            close()
            await saved('Extra pay saved')
          }}
        >
          <People of={people} />
          <p className="text-ink-2">It does not change PF or ESI. If the payroll of that month is a draft, work it out again.</p>
        </FormModal>
      )}
    </>
  )
}

export function MyLoans() {
  const [open, setOpen] = useState<Loan | null>(null)
  return (
    <>
      <PageHead title="My loans" note="Advances and loans, and what is left to pay back. Ask for one under My requests." />
      <DataList<Loan> url="/my-hr/loans/" columns={[{ head: 'For', cell: (l) => <span className="font-medium">{l.note || 'Loan'}</span> }, ...loanColumns, { head: 'Actions', right: true, cell: (l) => <Press about={l.note} onClick={() => setOpen(l)}>History</Press> }]} empty="You have no loans." />
      {open && <LoanHistory url={`/my-hr/loans/${open.id}/`} onClose={() => setOpen(null)} />}
    </>
  )
}
