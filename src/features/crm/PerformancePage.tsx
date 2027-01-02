import { Link, useSearchParams } from 'react-router'
import { DataList } from '../../components/DataList'
import { Loaded, PageHead, Who } from '../../components/ui'
import { useList } from '../../lib/query'
import { useCan } from '../../lib/session'
import type { Performance, Performer } from '../../lib/types'
import { Employee } from './EmployeePage'
import { Numbers, PeriodPicker, RANKS, Trend, usePeriod } from './performance'

/** Everyone for those who see every lead. Others see only themselves. */
export default function PerformancePage() {
  return useCan()('lead.view_all') ? <Team /> : <Employee id="me" />
}

function Team() {
  const { query, ...days } = usePeriod()
  const [params, setParams] = useSearchParams()
  const report = useList<Performance>(`/crm/performance/summary/?${query}`)
  const by = RANKS.find((r) => r.value === params.get('by'))?.value ?? 'joined'
  const items = (p: Performer, list: string) => ({ to: `/crm/performance/${p.id}?${query}&${list}#list`, className: 'hover:text-link hover:underline' })
  const rankBy = (value: string) =>
    setParams((old) => {
      const next = new URLSearchParams(old)
      next.delete('page')
      next.set('by', value)
      return next
    })
  return (
    <>
      <PageHead title="Performance" note="Calls and conversions of your team." />
      <PeriodPicker {...days} />
      <Loaded query={report}>
        {(r) => (
          <div className={`transition-opacity ${report.isOld ? 'opacity-60' : ''}`}>
            <Numbers numbers={r.numbers} to={(items) => `/crm/performance/items?${query}&${items}`} />
          </div>
        )}
      </Loaded>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg">Employee leaderboard</h2>
          <p className="text-ink-2">Press a name for everything about them, or a number for what it counts.</p>
        </div>
        <div role="group" aria-label="Rank by" className="pills">
          {RANKS.map((r) => (
            <button key={r.value} type="button" className="pill" aria-current={by === r.value ? 'true' : undefined} onClick={() => rankBy(r.value)}>
              {r.label}
            </button>
          ))}
        </div>
      </div>
      <DataList<Performer>
        url="/crm/performance/"
        fixed={{ ...days.period, by }}
        columns={[
          { head: 'Rank', cell: (p) => <Rank rank={p[by] ? p.rank : null} /> },
          { head: 'Employee', cell: (p) => <Who name={p.name} to={`/crm/performance/${p.id}?${query}`} note={p.role} /> },
          { head: 'Calls', right: true, cell: (p) => <Link {...items(p, 'list=calls')}>{p.calls}</Link> },
          { head: 'Connected', right: true, cell: (p) => <Link {...items(p, 'list=calls&status=connected')}><Share n={p.connected} of={p.calls} /></Link> },
          { head: 'Follow-ups done', right: true, cell: (p) => <Link {...items(p, 'list=follow-ups')}>{p.follow_ups}</Link> },
          { head: 'Joined', right: true, cell: (p) => <Link {...items(p, 'list=closed&show=won')}><span className="font-semibold">{p.joined}</span></Link> },
          { head: 'Lost', right: true, cell: (p) => <Link {...items(p, 'list=closed&show=lost')}>{p.lost}</Link> },
          { head: 'Conversion', right: true, cell: (p) => <Link {...items(p, 'list=closed')}>{p.conversion === null ? '–' : `${p.conversion}%`}</Link> },
        ]}
        empty="Nobody works with leads yet."
      />
      {report.data && (
        <div className={`mt-6 transition-opacity ${report.isOld ? 'opacity-60' : ''}`}>
          <Trend unit={report.data.unit} trend={report.data.trend} />
        </div>
      )}
    </>
  )
}

/** A number, and how much that is of all of them. */
function Share({ n, of }: { n: number; of: number }) {
  return (
    <>
      {n} {of > 0 && <span className="text-xs text-ink-2">({Math.round((n / of) * 100)}%)</span>}
    </>
  )
}

/** Nobody is first with nothing done. */
function Rank({ rank }: { rank: number | null }) {
  if (rank === null) return <span className="text-ink-2">–</span>
  const top = rank === 1 ? 'bg-link text-white' : rank <= 3 ? 'bg-lilac text-link' : 'text-ink-2'
  return <span className={`inline-flex size-8 items-center justify-center rounded-full font-semibold tabular-nums ${top}`}>{rank}</span>
}
