import { Link, useParams } from 'react-router'
import type { Column } from '../../components/DataList'
import { DataList } from '../../components/DataList'
import { TrainerNames } from '../../components/TrainerNames'
import { Badge, Crumb, PageHead, Who } from '../../components/ui'
import { courseChoice } from '../../lib/choices'
import { date, when } from '../../lib/format'
import { isTrainer, useMe } from '../../lib/session'
import type { AttemptRow, Enrollment, PaperRequest, SubmissionRow } from '../../lib/types'
import type { PendingKind } from './pending'
import { usePending } from './pending'

type Row = { id: string; student: string; course: string; trainer_names?: string[] }

const student = <T extends Row>(to: (row: T) => string): Column<T> => ({ head: 'Student', cell: (r) => <Who name={r.student} to={to(r)} /> })

const COLUMNS: { requests: Column<AttemptRow>[]; exams: Column<AttemptRow>[]; assignments: Column<SubmissionRow>[]; papers: Column<PaperRequest>[]; fees: Column<Enrollment>[] } = {
  requests: [
    student((a) => `/courses/${a.course_id}/exams/${a.exam_id}?view=students`),
    { head: 'Exam', cell: (a) => a.exam },
    { head: 'Time asked for', sort: 'wanted', cell: (a) => when(a.wanted_at) },
    { head: 'Note', cell: (a) => a.note || '–' },
  ],
  exams: [
    student((a) => `/courses/${a.course_id}/attempts/${a.id}`),
    { head: 'Exam', cell: (a) => a.exam },
    { head: 'Submitted', sort: 'handed_in', cell: (a) => when(a.submitted_at) },
  ],
  assignments: [
    student((s) => `/courses/${s.course_id}/submissions/${s.id}`),
    { head: 'Assignment', cell: (s) => s.assignment },
    { head: 'Submitted', sort: 'handed_in', cell: (s) => when(s.submitted_at) },
  ],
  papers: [
    student((r) => `/scorecards/${r.enrollment_id}`),
    { head: 'Asked for', cell: (r) => (r.kind === 'certificate' ? 'Certificate' : 'Score card') },
    { head: 'Date', sort: 'added', cell: (r) => when(r.created_at) },
    { head: 'Note', cell: (r) => r.note || '–' },
  ],
  fees: [
    student((e) => `/enrollments/${e.id}`),
    { head: 'Payment', cell: (e) => <Badge value={e.payment_status} /> },
    { head: 'Enrolled', sort: 'added', cell: (e) => date(e.created_at) },
  ],
}

/** Everything of one kind that is waiting, the longest wait first. */
export default function PendingPage() {
  const { kind } = useParams()
  const trainer = isTrainer(useMe())
  const items = usePending()
  const now = items.find((p) => p.kind === kind)
  if (!now) return <p className="card py-10 text-center">There is nothing here for you.</p>
  const [first, ...rest] = COLUMNS[now.kind as PendingKind] as Column<Row>[]
  const columns: Column<Row>[] = [
    first,
    { head: 'Course', cell: (r) => r.course },
    // Trainers only see their own courses.
    ...(trainer ? [] : [{ head: 'Trainer', cell: (r: Row) => <TrainerNames names={r.trainer_names} /> }]),
    ...rest,
  ]
  return (
    <>
      <Crumb to="/">Dashboard</Crumb>
      <PageHead title={now.label} />
      <nav aria-label="Pending" className="pills mb-5 w-fit">
        {items.map((p) => (
          <Link key={p.kind} to={`/pending/${p.kind}`} aria-current={p === now ? 'page' : undefined} className="pill">
            {p.label}
          </Link>
        ))}
      </nav>
      <DataList<Row>
        key={now.kind}
        url={now.url}
        fixed={now.fixed}
        search="Search student"
        pickers={[{ name: 'course', label: 'Course', source: '/courses/', option: courseChoice }]}
        columns={columns}
        empty="Nothing is waiting."
      />
    </>
  )
}
