import type { ReactNode } from 'react'
import { Empty, Loaded, PageHead, Panel } from '../../components/ui'
import { money } from '../../lib/format'
import { useApi } from '../../lib/query'
import { monthName } from './options'
import type { Report } from './types'

/** Names with a bar behind each number. */
function Rows({ rows, show = String }: { rows: { name: string; value: number }[]; show?: (n: number) => ReactNode }) {
  const most = Math.max(1, ...rows.map((r) => r.value))
  if (!rows.some((r) => r.value)) return <Empty icon="chart">Nothing yet.</Empty>
  return (
    <ul className="space-y-4 p-5">
      {rows.map((r) => (
        <li key={r.name}>
          <span className="flex justify-between gap-3"><span className="min-w-0 break-words">{r.name}</span><span className="font-medium tabular-nums">{show(r.value)}</span></span>
          <span aria-hidden className="mt-1.5 block h-2 rounded-full bg-canvas"><span className="block h-2 rounded-full bg-link" style={{ width: `${(r.value / most) * 100}%` }} /></span>
        </li>
      ))}
    </ul>
  )
}
const people = (rows: { name: string; people: number }[]) => rows.map((r) => ({ name: r.name, value: r.people }))

export default function ReportsPage() {
  return (
    <>
      <PageHead title="Reports" note="Your staff over the last twelve months." />
      <Loaded query={useApi<Report>('/hr/reports/')}>
        {(r) => {
          const numbers: [string, ReactNode][] = [
            ['Working here', r.active],
            ['Have left', r.inactive],
            ['Left in a year, of all staff', `${r.turnover}%`],
            ...(r.hiring ? ([['Open vacancies', r.hiring.open_vacancies]] as [string, ReactNode][]) : []),
          ]
          return (
            <div className="space-y-6">
              <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                {numbers.map(([name, value]) => <div key={name} className="card p-4"><dt className="text-ink-2">{name}</dt><dd className="font-display text-2xl font-semibold tabular-nums">{value}</dd></div>)}
              </dl>
              <Panel title="Month by month" icon="calendar">
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="text-ink-2">
                      <tr>{['Month', 'People', 'Joined', 'Left', ...(r.cost ? ['Salary cost'] : []), ...(r.attendance ? ['Attendance', 'Times late'] : [])].map((h, n) => <th key={h} scope="col" className={`px-5 py-3 font-medium whitespace-nowrap ${n ? 'text-right' : ''}`}>{h}</th>)}</tr>
                    </thead>
                    <tbody className="divide-y divide-line border-t border-line tabular-nums">
                      {r.months.map((m, n) => {
                        const percent = r.attendance?.[n].percent ?? null
                        return (
                          <tr key={m.month}>
                            <th scope="row" className="px-5 py-3 font-medium whitespace-nowrap">{monthName(m.month)}</th>
                            {[m.people, m.joined || '–', m.left || '–', ...(r.cost ? [Number(r.cost[n].amount) ? money(r.cost[n].amount) : '–'] : []), ...(r.attendance ? [percent === null ? '–' : `${percent}%`, r.attendance[n].late || '–'] : [])].map((v, i) => <td key={i} className="px-5 py-3 text-right whitespace-nowrap">{v}</td>)}
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
                <p className="border-t border-line px-5 py-3 text-ink-2">Salary cost is gross pay with the academy’s PF and ESI, for approved payrolls. Attendance counts only days that were marked.</p>
              </Panel>
              <div className="grid items-start gap-6 lg:grid-cols-2">
                <Panel title="By department" icon="layers"><Rows rows={people(r.departments)} /></Panel>
                <Panel title="By employment" icon="badge"><Rows rows={people(r.types)} /></Panel>
                {r.leave && <Panel title="Leave taken in a year" icon="calendar"><Rows rows={r.leave.map((l) => ({ name: l.name, value: l.days }))} show={(n) => `${n} days`} /></Panel>}
                {r.hiring && <Panel title="Candidates" icon="users"><Rows rows={people(r.hiring.stages)} /></Panel>}
              </div>
            </div>
          )
        }}
      </Loaded>
    </>
  )
}
