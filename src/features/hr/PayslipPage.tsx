import { useState } from 'react'
import { useParams } from 'react-router'
import { FormModal } from '../../components/Form'
import { act, saved } from '../../components/toast'
import { Badge, Crumb, Details, Loaded, PageHead } from '../../components/ui'
import { api } from '../../lib/api'
import { money } from '../../lib/format'
import { useApi } from '../../lib/query'
import { useCan, useMe } from '../../lib/session'
import { day, monthName } from './options'
import { Press } from './parts'
import type { Payslip } from './types'

const PrintButton = () => (
  <button type="button" className="btn-main" onClick={() => window.print()}>
    Print or save as PDF
  </button>
)

/** For HR: a draft can still be changed here. */
export default function PayslipPage() {
  const { id } = useParams()
  const can = useCan()
  const [adding, setAdding] = useState(false)
  const url = `/hr/payslips/${id}/`
  return (
    <Loaded query={useApi<Payslip>(url)}>
      {(p) => {
        const open = p.status === 'draft' && can('payroll.run')
        return (
          <>
            <div>
              <Crumb to="/hr/payroll">Payroll</Crumb>
              <PageHead title={p.name} note={<>{monthName(p.month)} <Badge value={p.status} /></>}>
                {open && (
                  <button type="button" className="btn-plain" onClick={() => setAdding(true)}>
                    Add a line
                  </button>
                )}
                <PrintButton />
              </PageHead>
              {p.warnings?.map((w) => <p key={w} className="mb-4 rounded-xl bg-warn-bg px-4 py-3">{w}</p>)}
            </div>
            <Paper slip={p} remove={open ? (line) => act(() => api.delete(`${url}lines/${line}/`), 'Line removed') : undefined} />
            {adding && (
              <FormModal<Record<string, string>>
                title="Add a line"
                submit="Add"
                onClose={() => setAdding(false)}
                values={{ kind: 'earning', goes_to: '' }}
                fields={(v) => [
                  { name: 'kind', label: 'Kind', type: 'select', required: true, options: [{ value: 'earning', label: 'Earning, such as a bonus or extra classes' }, { value: 'deduction', label: 'Deduction, such as an advance or tax' }] },
                  { name: 'name', label: 'Name', required: true },
                  { name: 'amount', label: 'Amount', type: 'number', step: '0.01', min: 0.01, required: true },
                  ...(v.kind === 'deduction' ? [{ name: 'goes_to', label: 'It is a tax', type: 'select' as const, options: [{ value: 'tds', label: 'Income tax (TDS)' }, { value: 'pt', label: 'Professional tax' }] }] : []),
                ]}
                onSubmit={async (data) => {
                  await api.post(`${url}lines/`, data)
                  setAdding(false)
                  await saved('Line added')
                }}
              >
                <p className="text-ink-2">Only for this month. It does not change PF or ESI.</p>
              </FormModal>
            )}
          </>
        )
      }}
    </Loaded>
  )
}

/** For the person themselves. */
export function MyPayslip() {
  const { id } = useParams()
  return (
    <Loaded query={useApi<Payslip>(`/my-hr/payslips/${id}/`)}>
      {(p) => (
        <>
          <div>
            <Crumb to="/my-hr/payslips">My payslips</Crumb>
            <PageHead title={monthName(p.month)} note={p.status === 'paid' ? `Paid on ${day(p.paid_on)}` : 'Approved, and not paid yet'}><PrintButton /></PageHead>
          </div>
          <Paper slip={p} />
        </>
      )}
    </Loaded>
  )
}

function Paper({ slip: p, remove }: { slip: Payslip; remove?: (line: string) => void }) {
  const me = useMe()
  const has = (value: string) => Number(value) > 0
  const part = (title: string, kinds: string[], sum: string) => (
    <section className="min-w-0">
      <h3 className="mb-2 border-b border-line pb-2 text-base">{title}</h3>
      <dl className="space-y-2">
        {p.lines.filter((l) => kinds.includes(l.kind)).map((l) => (
          <div key={l.id} className="flex justify-between gap-4">
            <dt className="min-w-0 break-words">{l.name} {remove && l.by_hand && <Press bad about={l.name} onClick={() => remove(l.id)}>Remove</Press>}</dt>
            <dd className="tabular-nums">{money(l.amount)}</dd>
          </div>
        ))}
        <div className="flex justify-between gap-4 border-t border-line pt-2 font-medium">
          <dt>Total</dt>
          <dd className="tabular-nums">{money(sum)}</dd>
        </div>
      </dl>
    </section>
  )
  return (
    <article className="paper card max-w-4xl space-y-6 sm:p-8">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-4">
        <div>
          <p className="font-display text-xl font-semibold">{me.academy.name}</p>
          <h2 className="text-base font-medium">Payslip for {monthName(p.month)}</h2>
        </div>
        {p.status === 'draft' && <p className="font-medium text-warn">Draft</p>}
      </header>
      <Details
        items={[
          ['Name', p.name],
          ['Employee number', p.code],
          ['Job', [p.job_title, p.department].filter(Boolean).join(', ')],
          ['Days paid', `${p.paid_days} of ${p.month_days}`],
          ['PAN', p.pan],
          ['Bank account', [p.bank_name, p.bank_account].filter(Boolean).join(', ')],
          ...(p.uan ? [['UAN', p.uan] as [string, string]] : []),
          ...(p.esi_number ? [['ESI number', p.esi_number] as [string, string]] : []),
        ]}
      />
      <div className="grid gap-8 sm:grid-cols-2">
        {part('Earnings', ['earning'], p.gross)}
        {part('Deductions', ['deduction'], p.deductions)}
      </div>
      {has(p.reimbursed) && part('Expense claims paid back', ['reimbursement'], p.reimbursed)}
      <p className="flex flex-wrap justify-between gap-4 rounded-xl bg-canvas px-5 py-4 text-lg font-semibold">
        <span>Net pay</span>
        <span className="tabular-nums">{money(p.net)}</span>
      </p>
      {(has(p.pf_employer) || has(p.eps) || has(p.esi_employer)) && (
        <p className="text-ink-2">
          Paid by the academy on top:{' '}
          {[has(p.pf_employer) || has(p.eps) ? `provident fund ${money(p.pf_employer)}, pension ${money(p.eps)}` : '', has(p.esi_employer) ? `ESI ${money(p.esi_employer)}` : ''].filter(Boolean).join(', ')}.
        </p>
      )}
      <p className="text-ink-2">
        This financial year so far: gross {money(p.to_date.gross)}, PF {money(p.to_date.pf)}, income tax {money(p.to_date.tds)}, net pay {money(p.to_date.net_pay)}.
      </p>
      <p className="text-xs text-ink-2">Made by computer, so it needs no signature.</p>
    </article>
  )
}
