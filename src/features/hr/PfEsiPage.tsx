import { useSearchParams } from 'react-router'
import { DataList } from '../../components/DataList'
import { Badge, Empty, Loaded, PageHead, Panel } from '../../components/ui'
import { money } from '../../lib/format'
import { useApi } from '../../lib/query'
import type { Page } from '../../lib/types'
import { monthName } from './options'
import { Person } from './parts'
import { Sums } from './Sums'
import type { HrSettings, Payroll, PayrollRun, PayslipRow } from './types'

export default function PfEsiPage() {
  const [params, setParams] = useSearchParams()
  // 100 months are more than eight years. One month is one row.
  const latest = useApi<Page<Payroll>>('/hr/payroll/?page_size=100')
  const id = params.get('payroll') || latest.data?.results[0]?.id
  const rules = useApi<HrSettings>('/hr/settings/').data
  return (
    <>
      <PageHead title="PF and ESI" note="What is owed for each month, for your EPFO and ESIC returns.">
        {id && (
          <select aria-label="Month" className="input w-auto" value={id} onChange={(e) => setParams({ payroll: e.target.value })}>
            {latest.data?.results.map((p) => <option key={p.id} value={p.id}>{monthName(p.month)}</option>)}
          </select>
        )}
      </PageHead>
      {rules && !rules.pf_on && !rules.esi_on && <p className="mb-4 rounded-xl bg-lilac px-4 py-3">PF and ESI are switched off in HR settings. Switch them on once your academy is registered.</p>}
      <Loaded query={latest}>{() => (id ? <Month key={id} id={id} /> : <div className="card"><Empty icon="shield">Nothing yet. It comes with your first payroll.</Empty></div>)}</Loaded>
    </>
  )
}

function Month({ id }: { id: string }) {
  return (
    <>
      <Loaded query={useApi<PayrollRun>(`/hr/payroll/${id}/`)}>
        {({ totals: t, month, status }) => (
          <>
            <p className="mb-4 flex items-center gap-3 font-medium">{monthName(month)} <Badge value={status} /></p>
            <div className="mb-6 grid items-start gap-4 lg:grid-cols-2">
              <Panel title="Provident fund (EPFO)" icon="shield">
                <Sums rows={[['Employees’ share', t.pf_employee], ['Academy’s share, provident fund', t.pf_employer], ['Academy’s share, pension (EPS)', t.eps], ['Insurance (EDLI)', t.edli], ['Administration', t.pf_admin]]} total={['To pay', t.pf_total]} />
              </Panel>
              <Panel title="State insurance (ESIC)" icon="shield">
                <Sums rows={[['Employees’ share', t.esi_employee], ['Academy’s share', t.esi_employer]]} total={['To pay', t.esi_total]} />
              </Panel>
            </div>
          </>
        )}
      </Loaded>
      <DataList<PayslipRow>
        url="/hr/payslips/"
        fixed={{ payroll: id }}
        search="Search name or number"
        kpis={[
          { show: '', label: 'People', icon: 'users' },
          { show: 'pf', label: 'In PF', icon: 'shield' },
          { show: 'esi', label: 'In ESI', icon: 'shield' },
        ]}
        columns={[
          { head: 'Employee', sort: 'name', cell: (s) => <Person name={s.name} id={s.employee_id} note={[s.uan && `UAN ${s.uan}`, s.esi_number && `ESI ${s.esi_number}`].filter(Boolean).join(' · ') || s.code} /> },
          { head: 'PF wages', right: true, cell: (s) => money(s.pf_wages) },
          { head: 'PF, employee', right: true, cell: (s) => money(s.pf_employee) },
          { head: 'PF, academy', right: true, cell: (s) => money(s.pf_employer) },
          { head: 'Pension', right: true, cell: (s) => money(s.eps) },
          { head: 'ESI, employee', right: true, cell: (s) => money(s.esi_employee) },
          { head: 'ESI, academy', right: true, cell: (s) => money(s.esi_employer) },
        ]}
        empty="Nobody here."
      />
    </>
  )
}
