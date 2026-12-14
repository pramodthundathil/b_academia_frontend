import { Link } from 'react-router'
import { DataList } from '../../components/DataList'
import { Badge } from '../../components/ui'
import { marks, when } from '../../lib/format'
import { useCan } from '../../lib/session'
import type { AttemptRow, ScoreCard, SubmissionRow } from '../../lib/types'

/** Every exam one student has taken. Opening one shows their answers. */
export function ExamAnswers({ card: c }: { card: ScoreCard }) {
  const can = useCan()
  return (
    <DataList<AttemptRow>
      url="/attempts/"
      fixed={{ enrollment: c.id }}
      columns={[
        {
          head: 'Exam',
          cell: (a) =>
            (a.status === 'submitted' || a.status === 'marked') && can('exam.results_view') ? (
              <Link to={`/courses/${c.course_id}/attempts/${a.id}`} className="link">
                {a.exam}
              </Link>
            ) : (
              a.exam
            ),
        },
        { head: 'Status', cell: (a) => <Badge value={a.status}>{a.status === 'submitted' ? 'To mark' : undefined}</Badge> },
        { head: 'Handed in', cell: (a) => when(a.submitted_at) },
        {
          head: 'Marks',
          cell: (a) =>
            a.status === 'marked' ? (
              <>
                {marks(a.score)} of {marks(a.max_score)} <span className={a.passed ? 'text-ok' : 'text-bad'}>({a.passed ? 'passed' : 'not passed'})</span>
              </>
            ) : (
              '–'
            ),
        },
      ]}
      empty="This student has not taken an exam yet."
    />
  )
}

/** Every assignment one student has handed in. */
export function AssignmentAnswers({ card: c }: { card: ScoreCard }) {
  return (
    <DataList<SubmissionRow>
      url="/submissions/"
      fixed={{ enrollment: c.id }}
      columns={[
        {
          head: 'Assignment',
          cell: (s) => (
            <Link to={`/courses/${c.course_id}/submissions/${s.id}`} className="link">
              {s.assignment}
            </Link>
          ),
        },
        { head: 'Status', cell: (s) => <Badge value={s.status}>{{ submitted: 'To mark', returned: 'Sent back', graded: 'Marked' }[s.status]}</Badge> },
        { head: 'Handed in', cell: (s) => `${when(s.submitted_at)}${s.is_late ? ', late' : ''}` },
        { head: 'Marks', cell: (s) => (s.marks === null ? '–' : `${marks(s.marks)} of ${s.max_marks}`) },
      ]}
      empty="This student has not handed in an assignment yet."
    />
  )
}
