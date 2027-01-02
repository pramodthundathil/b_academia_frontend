import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Ring } from '../../components/Progress'
import { AssignmentMarksList, ExamMarks, FinalScore } from './MarksTables'
import { marks } from '../../lib/format'
import type { MyMarks, ScoreCard as Card } from '../../lib/types'

type Props = {
  card: Card
  /** The address of the score card on the server. */
  base: string
  examTo?: (id: string) => string
  assignmentTo?: (id: string) => string
  /** What can be printed. */
  children?: ReactNode
}

/** Progress and marks of one student in one course. */
export function ScoreCard({ card: c, base, examTo, assignmentTo, children }: Props) {
  return (
    <div className="space-y-6">
      <section className="card flex flex-wrap items-center gap-5">
        <Ring percent={c.percent} label="Course progress" size={84} />
        <p className="min-w-0 flex-1 basis-60">
          {c.done} of {c.total} required videos and files finished.
        </p>
      </section>
      <FinalScore totals={c.totals} />
      <ExamMarks exams={c.exams} to={examTo} />
      <section>
        <h2 className="mb-3 text-lg">Assignments</h2>
        <AssignmentMarksList url={`${base}assignments/`} to={assignmentTo} />
      </section>
      {children}
    </div>
  )
}

/** Marks for every exam, and for the assignments of each subject. */
export function Marks({ data, examTo }: { data: MyMarks; examTo?: (id: string) => string }) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {data.exams.length > 0 && (
        <div>
          <h3 className="text-base">Exams</h3>
          <ul className="divide-y divide-line">
            {data.exams.map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-3 py-2">
                {examTo ? (
                  <Link to={examTo(e.id)} className="link min-w-0 break-words">
                    {e.title}
                  </Link>
                ) : (
                  <span className="min-w-0 break-words">{e.title}</span>
                )}
                {e.result ? (
                  <span className="text-right">
                    {marks(e.result.score)} of {marks(e.result.max_score)} <span className={e.result.passed ? 'text-ok' : 'text-bad'}>({e.result.passed ? 'passed' : 'not passed'})</span>
                  </span>
                ) : (
                  <span className="text-ink-2">No result yet</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      {data.assignments.length > 0 && (
        <div>
          <h3 className="text-base">Assignments</h3>
          <ul className="divide-y divide-line">
            {data.assignments.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 py-2">
                <span className="min-w-0 break-words">{a.title}</span>
                <span className="text-right">
                  <span className="text-ink-2">
                    {a.handed_in} of {a.total} handed in
                  </span>
                  {a.out_of !== null && `, ${marks(a.marks)} of ${a.out_of} marks`}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
