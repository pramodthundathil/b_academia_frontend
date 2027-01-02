import { useSearchParams } from 'react-router'
import { DataList } from '../../components/DataList'
import { PageHead } from '../../components/ui'
import { Tabs } from '../people/report'
import { payslipColumns, salaryColumns } from './parts'
import type { PayslipRow, Salary } from './types'

export default function MyPayslipsPage() {
  const now = useSearchParams()[0].get('tab') ?? ''
  return (
    <>
      <PageHead title="My pay" note="Payslips appear here once the month’s payroll is approved." />
      <Tabs name="My pay" tabs={[{ key: '', label: 'Payslips' }, { key: 'salary', label: 'Salary history' }]} now={now} />
      {now === 'salary' ? (
        <DataList<Salary> url="/my-hr/salaries/" also={['tab']} columns={salaryColumns} empty="No salary is set yet." />
      ) : (
        <DataList<PayslipRow> url="/my-hr/payslips/" columns={payslipColumns('/my-hr/payslips')} empty="No payslips yet." />
      )}
    </>
  )
}
