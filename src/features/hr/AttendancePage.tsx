import { useSearchParams } from 'react-router'
import { DataList } from '../../components/DataList'
import { act } from '../../components/toast'
import { Badge, PageHead } from '../../components/ui'
import { api } from '../../lib/api'
import { namedChoice } from '../../lib/choices'
import { useApi } from '../../lib/query'
import { at, minutes, todayBox } from './options'
import { Person } from './parts'
import type { Mark } from './types'

const MARKS = [
  { value: 'present', label: 'Present' },
  { value: 'half_day', label: 'Half day' },
  { value: 'absent', label: 'Absent' },
] as const

export default function AttendancePage() {
  const [params, setParams] = useSearchParams()
  const day = params.get('day') || todayBox()
  const isOff = useApi<{ is_off: boolean }>(`/hr/attendance/?day=${day}`).data?.is_off
  const mark = (rows: Mark[], status: string) => act(() => api.post('/hr/attendance/', { day, rows: rows.map((r) => ({ employee: r.id, status })) }), 'Attendance saved')
  return (
    <>
      <PageHead title="Attendance" note="An absence or half day without leave is taken off the pay. A day left empty counts as worked.">
        <label className="flex items-center gap-2">
          <span className="font-medium">Day</span>
          <input
            type="date"
            className="input w-auto"
            max={todayBox()}
            value={day}
            onChange={(e) =>
              setParams((old) => {
                const next = new URLSearchParams(old)
                next.delete('page')
                if (e.target.value) next.set('day', e.target.value)
                else next.delete('day')
                return next
              })
            }
          />
        </label>
      </PageHead>
      {isOff && <p className="mb-4 rounded-xl bg-lilac px-4 py-3">This is a weekly off or a holiday, so absence on it does not change anyone’s pay.</p>}
      <DataList<Mark>
        key={day}
        url="/hr/attendance/"
        fixed={{ day }}
        search="Search name or number"
        pickers={[{ name: 'department', label: 'Department', source: '/hr/departments/', option: namedChoice }]}
        pick={{
          name: (r) => r.name,
          bar: (rows, done) =>
            MARKS.map((m) => (
              <button key={m.value} type="button" className="btn-plain" onClick={() => void mark(rows, m.value).then(done)}>
                {m.label}
              </button>
            )),
        }}
        columns={[
          { head: 'Employee', cell: (r) => <Person name={r.name} id={r.id} note={[r.code, r.department].filter(Boolean).join(' · ')} /> },
          { head: 'Leave', cell: (r) => (r.on_leave ? <Badge value="scheduled">{r.on_leave}{r.on_half_leave ? ', half day' : ''}</Badge> : '–') },
          {
            head: 'Came and went',
            cell: (r) =>
              r.in_at ? (
                <>
                  <p>{at(r.in_at)} to {r.out_at ? at(r.out_at) : '…'} {[r.in_place, r.out_place].map((place, n) => place && <a key={n} href={`https://www.google.com/maps?q=${place}`} target="_blank" rel="noreferrer" className="link text-xs">{n ? ' left from' : 'came to'}</a>)}</p>
                  {!!r.late && <p className="text-xs font-medium text-warn">{minutes(r.late)} late</p>}
                  {!!r.early && <p className="text-xs font-medium text-warn">{minutes(r.early)} early</p>}
                </>
              ) : (
                r.shift || '–'
              ),
          },
          {
            head: 'Attendance',
            right: true,
            cell: (r) => (
              <div role="group" aria-label={`Attendance of ${r.name}`} className="pills ml-auto w-fit max-sm:*:px-2!">
                {MARKS.map((m) => (
                  // Pressing the one chosen takes it away.
                  <button key={m.value} type="button" aria-current={r.status === m.value ? 'true' : undefined} className="pill" onClick={() => mark([r], r.status === m.value ? '' : m.value)}>
                    {m.label}
                  </button>
                ))}
              </div>
            ),
          },
        ]}
        empty="Nobody worked here on that day."
      />
    </>
  )
}
