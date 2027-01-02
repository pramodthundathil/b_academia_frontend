import type { ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { DataList } from '../../components/DataList'
import { Bar } from '../../components/Progress'
import { Badge } from '../../components/ui'
import { ago, date, label, marks, money, spent, when } from '../../lib/format'
import { useApi } from '../../lib/query'
import { isTrainer, useCan, useMe } from '../../lib/session'
import type { AttemptRow, Payment, StudentClass, StudentCourse, StudentSummary, SubmissionRow } from '../../lib/types'
import { EnrollmentList } from '../enrollments/EnrollmentList'
import { History } from '../learn/History'
import { ScoreCardList } from '../scorecards/ScoreCardList'
import { Stat, Stats, Tabs } from './report'
import { counts } from './counts'
import { ATTEMPT_STATUS, SUBMISSION_STATUS } from '../work/status'

type Tab = { key: string; label: string; permission?: string; /** Fees are not for trainers, whatever their role allows. */ academyOnly?: boolean }

const TABS: Tab[] = [
  { key: '', label: 'Overview' },
  { key: 'activity', label: 'Activity', permission: 'progress.view_students' },
  { key: 'exams', label: 'Exams', permission: 'exam.view' },
  { key: 'assignments', label: 'Assignments', permission: 'assignment.view' },
  { key: 'attendance', label: 'Attendance', permission: 'live.attendance_view' },
  { key: 'scorecards', label: 'Score cards', permission: 'scorecard.view' },
  { key: 'enrolments', label: 'Enrolments', permission: 'enrollment.view', academyOnly: true },
  { key: 'payments', label: 'Payments', permission: 'payment.view', academyOnly: true },
]

/** Everything about one student. Trainers see only the courses they teach: the server decides that. */
export function StudentReport({ id, about }: { id: string; about: ReactNode }) {
  const can = useCan()
  const trainer = isTrainer(useMe())
  const [params] = useSearchParams()
  const tabs = TABS.filter((t) => (!t.permission || can(t.permission)) && !(t.academyOnly && trainer))
  const tab = tabs.find((t) => t.key === params.get('tab'))?.key ?? ''
  return (
    <>
      <Tabs name="Student" tabs={tabs} now={tab} />
      {tab === '' && (
        <>
          {about}
          <Numbers id={id} />
          {can('progress.view_students') && <Courses id={id} />}
        </>
      )}
      {tab === 'activity' && (
        <History
          url={`/students/${id}/activity/`}
          search="Search videos, files or courses"
          note={(row) => row.flagged && <span className="text-warn">Check: more time reported than had passed</span>}
          empty="Nothing watched or opened yet."
        />
      )}
      {tab === 'exams' && <Exams id={id} />}
      {tab === 'assignments' && <Assignments id={id} />}
      {tab === 'attendance' && <Attendance id={id} />}
      {tab === 'scorecards' && <ScoreCardList studentId={id} empty="Not enrolled in any course yet." />}
      {tab === 'enrolments' && <EnrollmentList fixed={{ student: id }} hide="student" empty="Not enrolled in any course yet." />}
      {tab === 'payments' && <Payments id={id} />}
    </>
  )
}

function Numbers({ id }: { id: string }) {
  const query = useApi<StudentSummary>(`/students/${id}/summary/`)
  return (
    <Stats query={query}>
      {({ progress: p, exams: e, assignments: a, attendance: c, fees: f }) => (
        <>
          {p && (
            <Stat to="activity" icon="chart" title="Progress" value={`${p.percent}%`} note={`${p.done} of ${p.total} required videos and files`}>
              {p.seconds > 0 ? `${spent(p.seconds)} of study` : 'No study time yet'} · Last active: {ago(p.last_active).toLowerCase()}
            </Stat>
          )}
          {e && (
            <Stat to="exams" icon="exam" title="Exams" value={e.average === null ? '–' : `${e.average}%`} note={e.average === null ? 'No marked exams yet' : `Average of ${e.marked} marked`}>
              {counts([e.passed, 'passed'], [e.marked - e.passed, 'not passed'], [e.to_mark, 'to mark'], [e.missed, 'missed'])}
            </Stat>
          )}
          {a && (
            <Stat to="assignments" icon="pencil" title="Assignments" value={a.handed_in} note="Handed in">
              {counts([a.marked, 'marked'], [a.to_mark, 'to mark'], [a.returned, 'sent back'], [a.late, 'late'])}
            </Stat>
          )}
          {c && (
            <Stat to="attendance" icon="video" title="Attendance" value={c.held ? `${Math.round(((c.held - c.missed) * 100) / c.held)}%` : '–'} note={c.held ? `Came to ${c.held - c.missed} of ${c.held} live classes` : 'No live classes yet'}>
              {counts([c.left_early, 'left early'], [c.missed, 'missed'])}
            </Stat>
          )}
          {f && (
            <Stat to="payments" icon="wallet" title="Fees" value={money(f.paid)} note={`Paid in ${f.payments} ${f.payments === 1 ? 'payment' : 'payments'}`}>
              {Number(f.due) > 0 && <span className="text-bad">{money(f.due)} still to pay</span>}
            </Stat>
          )}
            </>
          )}
    </Stats>
  )
}

function Courses({ id }: { id: string }) {
  const can = useCan()
  return (
    <>
      <h2 className="mb-3 text-lg">Progress in each course</h2>
      <DataList<StudentCourse>
        url={`/students/${id}/courses/`}
        columns={[
          {
            head: 'Course',
            cell: (c) =>
              c.course_id ? (
                <Link to={`/courses/${c.course_id}/students/${c.id}`} className="link">
                  {c.course}
                </Link>
              ) : (
                <span className="font-medium">{c.course}</span>
              ),
          },
          {
            head: 'Progress',
            cell: (c) => (
              <div className="w-36">
                <p className="mb-1">
                  {c.percent}% <span className="text-ink-2">({c.done} of {c.total})</span>
                </p>
                <Bar percent={c.percent} label={`${c.course} progress`} />
              </div>
            ),
          },
          { head: 'Status', cell: (c) => <Badge value={c.status} /> },
          { head: 'Last active', cell: (c) => ago(c.last_active) },
          { head: 'Started', cell: (c) => date(c.starts_at) },
          { head: 'Access until', cell: (c) => date(c.access_expires_at) },
          ...(can('scorecard.view')
            ? [{ head: 'Report', cell: (c: StudentCourse) => <Link to={`/scorecards/${c.id}`} className="link" aria-label={`Score card for ${c.course}`}>Score card</Link> }]
            : []),
        ]}
        empty="Not enrolled in any course yet."
      />
    </>
  )
}

function Exams({ id }: { id: string }) {
  const can = useCan()
  return (
    <DataList<AttemptRow>
      url="/attempts/"
      fixed={{ student: id }}
      search="Search exams"
      filters={[{ name: 'status', label: 'Status', options: Object.entries(ATTEMPT_STATUS).map(([value, text]) => ({ value, label: text })) }]}
      columns={[
        {
          head: 'Exam',
          cell: (a) => (
            <>
              {(a.status === 'submitted' || a.status === 'marked') && can('exam.results_view') ? (
                <Link to={`/courses/${a.course_id}/attempts/${a.id}`} className="link">
                  {a.exam}
                </Link>
              ) : (
                <span className="font-medium">{a.exam}</span>
              )}
              <p className="text-xs text-ink-2">{[a.course, a.is_reattend && 'Reattend'].filter(Boolean).join(' · ')}</p>
            </>
          ),
        },
        { head: 'Status', cell: (a) => <Badge value={a.status}>{ATTEMPT_STATUS[a.status]}</Badge> },
        {
          head: 'When',
          cell: (a) => when(a.status === 'requested' || a.status === 'declined' ? a.wanted_at : a.status === 'approved' || a.status === 'missed' ? a.opens_at : (a.submitted_at ?? a.started_at)),
        },
        { head: 'Marks', right: true, cell: (a) => (a.status === 'marked' ? `${marks(a.score)} of ${marks(a.max_score)}` : '–') },
        {
          head: 'Result',
          right: true,
          cell: (a) => (a.status === 'marked' && a.percent !== null ? <span className={a.passed ? 'text-ok' : 'text-bad'}>{a.percent}%, {a.passed ? 'passed' : 'not passed'}</span> : '–'),
        },
      ]}
      empty="No exams taken or asked for yet."
    />
  )
}

function Assignments({ id }: { id: string }) {
  return (
    <DataList<SubmissionRow>
      url="/submissions/"
      fixed={{ student: id }}
      search="Search assignments"
      filters={[{ name: 'status', label: 'Status', options: Object.entries(SUBMISSION_STATUS).map(([value, text]) => ({ value, label: text })) }]}
      columns={[
        {
          head: 'Assignment',
          cell: (s) => (
            <>
              <Link to={`/courses/${s.course_id}/submissions/${s.id}`} className="link">
                {s.assignment}
              </Link>
              <p className="text-xs text-ink-2">{s.course}</p>
            </>
          ),
        },
        { head: 'Handed in', sort: 'handed_in', cell: (s) => <>{when(s.submitted_at)} {s.is_late && <span className="text-bad">(late)</span>}</> },
        { head: 'Status', cell: (s) => <Badge value={s.status}>{SUBMISSION_STATUS[s.status]}</Badge> },
        { head: 'Marks', right: true, cell: (s) => (s.marks === null ? '–' : `${marks(s.marks)} of ${s.max_marks}`) },
      ]}
      empty="Nothing handed in yet."
    />
  )
}

function Attendance({ id }: { id: string }) {
  const can = useCan()
  return (
    <>
      <p className="mb-4 text-ink-2">Live classes that have ended since the student enrolled. Classes on lessons they had not unlocked count as missed.</p>
      <DataList<StudentClass>
        url={`/students/${id}/attendance/`}
        search="Search classes or courses"
        filters={[{ name: 'status', label: 'Status', options: ['present', 'left_early', 'absent'].map((value) => ({ value, label: label(value) })) }]}
        columns={[
          {
            head: 'Class',
            cell: (c) => (
              <>
                {can('live.view') ? (
                  <Link to={`/courses/${c.course_id}/live/${c.id}`} className="link">
                    {c.title}
                  </Link>
                ) : (
                  <span className="font-medium">{c.title}</span>
                )}
                <p className="text-xs text-ink-2">{[c.course, c.subject].join(' · ')}</p>
              </>
            ),
          },
          { head: 'Date', cell: (c) => when(c.scheduled_at) },
          { head: 'Status', cell: (c) => <Badge value={c.status} /> },
          { head: 'Joined', cell: (c) => when(c.joined_at) },
          { head: 'Left', cell: (c) => when(c.left_at) },
          { head: 'Time in class', right: true, cell: (c) => spent(c.duration_seconds) },
        ]}
        empty="No live classes have been held yet."
      />
    </>
  )
}

function Payments({ id }: { id: string }) {
  const { data } = useApi<StudentSummary>(`/students/${id}/summary/`)
  const fees = data?.fees
  return (
    <>
      {fees && (
        <p className="mb-4">
          <span className="font-semibold">{money(fees.paid)}</span> paid so far.{' '}
          {Number(fees.due) > 0 && (
            <>
              <span className="font-semibold text-bad">{money(fees.due)}</span> still to pay.{' '}
              <Link to="?tab=enrolments&show=unpaid" className="link">
                See what is unpaid
              </Link>
            </>
          )}
        </p>
      )}
      <DataList<Payment>
        url="/payments/"
        fixed={{ student: id }}
        search="Search course or reference"
        columns={[
          {
            head: 'Course',
            cell: (p) => (
              <>
                <Link to={`/enrollments/${p.enrollment_id}`} className="link">
                  {p.course}
                </Link>
                {p.subject && <p className="text-xs text-ink-2">{p.subject}</p>}
              </>
            ),
          },
          { head: 'Date', sort: 'paid', cell: (p) => when(p.paid_at) },
          { head: 'Paid by', cell: (p) => p.method_label },
          { head: 'Reference', cell: (p) => p.reference },
          { head: 'Recorded by', cell: (p) => p.recorded_by || '–' },
          { head: 'Amount', sort: 'amount', right: true, cell: (p) => <span className="font-semibold tabular-nums">{money(p.amount, p.currency)}</span> },
        ]}
        empty="No payments yet."
      />
    </>
  )
}
