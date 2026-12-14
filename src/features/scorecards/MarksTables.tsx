import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { DataList } from '../../components/DataList'
import { Badge, Empty } from '../../components/ui'
import { marks } from '../../lib/format'
import type { AssignmentMarks, MyMarks, Score } from '../../lib/types'

const EXAM = { '': 'Not taken yet', started: 'In progress', submitted: 'Being marked', marked: 'Marked' }
const ASSIGNMENT = { todo: 'Not handed in', draft: 'Not handed in', closed: 'Closed', submitted: 'Being marked', returned: 'Sent back', graded: 'Marked' }

/** A letter, with its colour: green for A, red for F. */
function Grade({ score }: { score: Score | null }) {
  if (!score) return <>–</>
  const tone = score.grade === 'F' ? 'bg-bad-bg text-bad' : score.grade.startsWith('A') ? 'bg-ok-bg text-ok' : 'bg-lilac text-link'
  return <span className={`inline-flex min-w-9 justify-center rounded-full px-2.5 py-1 text-xs font-semibold ${tone}`}>{score.grade}</span>
}

const Name = ({ to, children }: { to?: string; children: ReactNode }) =>
  to ? (
    <Link to={to} className="link font-medium">
      {children}
    </Link>
  ) : (
    <span className="font-medium">{children}</span>
  )

const percent = (s: Score | null) => (s ? `${marks(s.percent)}%` : '–')

type Row = { key: string; cells: ReactNode[]; strong?: boolean }

/** A short table that arrives with the page. Longer ones use DataList. */
function Table({ heads, rows }: { heads: string[]; rows: Row[] }) {
  return (
    <table className="list w-full">
      <thead>
        <tr className="border-b border-line bg-canvas/70 text-left text-xs text-ink-2">
          {heads.map((h) => (
            <th key={h} className="px-5 py-3 font-medium">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-line">
        {rows.map((r) => (
          <tr key={r.key} className={r.strong ? 'bg-brand-soft font-semibold [&_.bg-lilac]:bg-white' : ''}>
            {r.cells.map((cell, i) => (
              <td key={heads[i]} data-label={heads[i]} className="px-5 py-3.5 tabular-nums">
                <div className="min-w-0 break-words">{cell}</div>
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** Exams, assignments, and both together. */
export function FinalScore({ totals: t }: { totals: MyMarks['totals'] }) {
  const row = (key: string, name: string, s: Score | null): Row => ({
    key,
    strong: key === 'all',
    cells: [<span key="name" className={key === 'all' ? '' : 'font-medium'}>{name}</span>, s ? marks(s.marks) : '–', s ? marks(s.out_of) : '–', percent(s), <Grade key="grade" score={s} />],
  })
  return (
    <section>
      <h2 className="text-lg">Final score</h2>
      <p className="mb-3 text-ink-2">Counts everything marked so far.</p>
      <div className="card overflow-hidden p-0">
        {t.all ? (
          <Table heads={['Work', 'Marks', 'Out of', 'Percentage', 'Grade']} rows={[row('exams', 'Exams', t.exams), row('assignments', 'Assignments', t.assignments), row('all', 'Total', t.all)]} />
        ) : (
          <Empty icon="award">Nothing is marked yet.</Empty>
        )}
      </div>
    </section>
  )
}

export function ExamMarks({ exams, to }: { exams: MyMarks['exams']; to?: (id: string) => string }) {
  return (
    <section>
      <h2 className="mb-3 text-lg">Exams</h2>
      <div className="card overflow-hidden p-0">
        {exams.length === 0 ? (
          <Empty icon="exam">This course has no exams yet.</Empty>
        ) : (
          <Table
            heads={['Exam', 'Subject', 'Marks', 'Out of', 'Percentage', 'Grade', 'Result']}
            rows={exams.map((e) => ({
              key: e.id,
              cells: [
                <Name key="name" to={to?.(e.id)}>{e.title}</Name>,
                e.subjects.join(', ') || '–',
                e.score ? marks(e.score.marks) : '–',
                marks(e.score ? e.score.out_of : e.total_marks),
                percent(e.score),
                <Grade key="grade" score={e.score} />,
                e.result ? <span key="result" className={e.result.passed ? 'text-ok' : 'text-bad'}>{e.result.passed ? 'Passed' : 'Not passed'}</span> : <span key="result" className="text-ink-2">{EXAM[e.status]}</span>,
              ],
            }))}
          />
        )}
      </div>
    </section>
  )
}

export function AssignmentMarksList({ url, to }: { url: string; to?: (id: string) => string }) {
  return (
    <DataList<AssignmentMarks>
      url={url}
      columns={[
        { head: 'Assignment', cell: (a) => <Name to={to?.(a.id)}>{a.title}</Name> },
        { head: 'Subject', cell: (a) => a.subject },
        { head: 'Marks', cell: (a) => (a.score ? marks(a.score.marks) : '–') },
        { head: 'Out of', cell: (a) => a.max_marks },
        { head: 'Percentage', cell: (a) => percent(a.score) },
        { head: 'Grade', cell: (a) => <Grade score={a.score} /> },
        { head: 'Status', cell: (a) => <Badge value={a.state}>{ASSIGNMENT[a.state]}</Badge> },
      ]}
      empty="This course has no assignments yet."
    />
  )
}
