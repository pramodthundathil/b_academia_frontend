import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { DataList } from '../../components/DataList'
import type { Field } from '../../components/Form'
import { Form, FormModal } from '../../components/Form'
import { act, saved } from '../../components/toast'
import { Badge, Crumb, Loaded, PageHead } from '../../components/ui'
import { api } from '../../lib/api'
import { marks, when } from '../../lib/format'
import { useApi } from '../../lib/query'
import { useCan } from '../../lib/session'
import type { AttemptRow, Exam, ExamActivityRow, ExamDetail, Subject } from '../../lib/types'
import { activitySummary } from '../learn/work'
import { Questions } from './Questions'
import { ATTEMPT_STATUS as STATUS } from './status'

/** The list this was opened from, or the exams of the course. */
function useBack(courseId: string): string {
  return (useLocation().state as { from?: string } | null)?.from ?? `/courses/${courseId}?tab=exams`
}

/** Make or edit an exam: its lessons, its questions, and the students taking it. */
export default function ExamPage() {
  const { id = '', examId = '' } = useParams()
  const [params] = useSearchParams()
  const isNew = examId === 'new'
  const back = useBack(id)
  const subjects = useApi<Subject[]>(`/courses/${id}/curriculum/`)
  const query = useApi<ExamDetail>(isNew ? null : `/exams/${examId}/`)
  // From a lesson, start with that lesson; from a subject, with all of its lessons.
  const lesson = params.get('lesson')
  const chosen = (list: Subject[]) => (lesson ? [lesson] : (list.find((s) => s.id === params.get('subject'))?.lessons.map((l) => l.id) ?? []))
  return (
    <div className="mx-auto max-w-4xl">
      <Crumb to={back}>All exams</Crumb>
      <Loaded query={subjects}>
        {(list) =>
          isNew ? (
            <>
              <PageHead title="Add exam" note="Add its questions next." />
              <Details courseId={id} subjects={list} start={chosen(list)} />
            </>
          ) : (
            <Loaded query={query}>{(e) => <Existing courseId={id} exam={e} subjects={list} />}</Loaded>
          )
        }
      </Loaded>
    </div>
  )
}

function Existing({ courseId, exam: e, subjects }: { courseId: string; exam: ExamDetail; subjects: Subject[] }) {
  const can = useCan()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [deleting, setDeleting] = useState(false)
  const back = useBack(courseId)
  const { state } = useLocation()
  const tab = params.get('view') ?? 'questions'
  const url = `/exams/${e.id}/`
  const waiting = e.requests + e.to_mark
  const tabs = [
    ['questions', `Questions (${e.questions_count})`],
    ['students', waiting ? `Students (${waiting} waiting)` : 'Students'],
    ['activities', 'Activities'],
    ['details', 'Details'],
  ]
  return (
    <>
      <PageHead
        title={
          <span className="flex flex-wrap items-center gap-3">
            {e.title} <Badge value={e.is_published ? 'published' : 'draft'} />
          </span>
        }
        note={`Opens after: ${e.lessons.map((l) => l.title).join(', ') || 'no lessons chosen'}`}
      >
        {can('exam.update') && (
          <button type="button" className="btn-plain" onClick={() => setDeleting(true)}>
            Delete
          </button>
        )}
        {can('exam.publish') && (
          <button type="button" className={e.is_published ? 'btn-plain' : 'btn-main'} disabled={!e.is_published && e.questions_count === 0} onClick={() => act(() => api.post(`${url}${e.is_published ? 'unpublish' : 'publish'}/`), e.is_published ? 'Hidden from students' : 'Published')}>
            {e.is_published ? 'Unpublish' : 'Publish'}
          </button>
        )}
      </PageHead>
      {!e.is_published && (
        <p className="mb-4 rounded-lg bg-warn-bg px-4 py-3 text-warn">
          Students cannot see this exam yet. {e.questions_count === 0 ? 'Add a question, then publish it.' : can('exam.publish') ? 'Publish it when it is ready.' : 'Ask an academy admin to publish it.'}
        </p>
      )}
      <nav aria-label="Exam" className="pills mb-5 w-fit">
        {tabs.map(([key, name]) => (
          <button key={key} type="button" aria-current={tab === key ? 'page' : undefined} onClick={() => setParams({ view: key }, { state })} className="pill">
            {name}
          </button>
        ))}
      </nav>
      {tab === 'questions' && <Questions exam={e} />}
      {tab === 'students' && <Students courseId={courseId} exam={e} />}
      {tab === 'activities' && <ExamActivities exam={e} />}
      {tab === 'details' && <Details courseId={courseId} subjects={subjects} exam={e} start={e.lessons.map((l) => l.id)} />}
      {deleting && (
        <FormModal
          title={`Delete ${e.title}?`}
          submit="Delete"
          danger
          fields={[]}
          onClose={() => setDeleting(false)}
          onSubmit={async () => {
            await api.delete(url)
            navigate(back)
            await saved('Exam deleted')
          }}
        >
          <p>Its questions are deleted too. This cannot be undone.</p>
        </FormModal>
      )}
    </>
  )
}

function Details({ courseId, subjects, exam, start }: { courseId: string; subjects: Subject[]; exam?: Exam; start: string[] }) {
  const navigate = useNavigate()
  const { state } = useLocation()
  const can = useCan()
  const groups = subjects.filter((s) => s.lessons.length).map((s) => ({ label: s.title, options: s.lessons.map((l) => ({ value: l.id, label: l.is_published ? l.title : `${l.title} (hidden)` })) }))
  if (!can(exam ? 'exam.update' : 'exam.create')) return <p className="card">You do not have permission to change this exam.</p>
  if (groups.length === 0) return <p className="card">Add a lesson to the course first. An exam covers one or more lessons.</p>
  const fields: Field[] = [
    { name: 'title', label: 'Title', required: true },
    { name: 'lessons', label: 'Lessons in this exam', type: 'choices', required: true, groups, help: 'The exam opens for a student when they complete all of these.' },
    { name: 'instructions', label: 'Instructions', type: 'rich' },
    { name: 'duration_minutes', label: 'Time allowed, in minutes', type: 'number', min: 1, required: true },
    { name: 'pass_percentage', label: 'Pass mark (%)', type: 'number', min: 0, required: true },
    { name: 'max_attempts', label: 'Times a student can take it', type: 'number', min: 1, required: true },
    {
      name: 'needs_approval',
      label: 'Students schedule a time first',
      type: 'checkbox',
      help: 'Applications are auto-approved, and students must start within 30 minutes of their scheduled time. Missed exams require approval to reschedule. Otherwise they start whenever they like.',
    },
  ]
  return (
    <div className="card">
      <Form
        fields={fields}
        values={exam ? { ...exam, lessons: start } : { lessons: start, duration_minutes: 60, pass_percentage: 40, max_attempts: 1, needs_approval: false }}
        submit={exam ? 'Save' : 'Add exam'}
        onSubmit={async (data: Record<string, unknown>) => {
          if (exam) {
            await api.patch(`/exams/${exam.id}/`, data)
            await saved('Saved')
          } else {
            const made = await api.post<Exam>('/exams/', { ...data, course: courseId })
            navigate(`/courses/${courseId}/exams/${made.id}`, { replace: true, state })
            await saved('Exam added. Now add its questions.')
          }
        }}
      />
    </div>
  )
}

function Students({ courseId, exam }: { courseId: string; exam: Exam }) {
  const can = useCan()
  const [deciding, setDeciding] = useState<{ row: AttemptRow; approve: boolean } | null>(null)
  const [rescheduling, setRescheduling] = useState<AttemptRow | null>(null)
  return (
    <>
      <DataList<AttemptRow>
        url="/attempts/"
        fixed={{ exam: exam.id }}
        search="Search students"
        filters={[{ name: 'status', label: 'Status', options: Object.entries(STATUS).map(([value, label]) => ({ value, label })) }]}
        columns={[
          {
            head: 'Student',
            cell: (a) => (
              <>
                {(a.status === 'submitted' || a.status === 'marked') && can('exam.results_view') ? (
                  <Link to={`/courses/${courseId}/attempts/${a.id}`} className="link">
                    {a.student}
                  </Link>
                ) : (
                  <span className="font-medium">{a.student}</span>
                )}
                {(a.is_reattend || a.reschedule_count > 0) && (
                  <p className="text-xs text-ink-2">
                    {[
                      a.is_reattend ? 'Reattend' : '',
                      a.reschedule_count > 0 ? `Rescheduled (${a.reschedule_count})` : '',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                )}
              </>
            ),
          },
          { head: 'Status', cell: (a) => <Badge value={a.status}>{STATUS[a.status]}</Badge> },
          {
            head: 'When',
            cell: (a) => (
              <>
                {a.status === 'requested' || a.status === 'declined' ? when(a.wanted_at) : a.status === 'approved' || a.status === 'missed' ? when(a.opens_at) : when(a.submitted_at ?? a.started_at)}
                {a.note && a.status === 'requested' && <p className="text-ink-2">{a.note}</p>}
              </>
            ),
          },
          {
            head: 'Result',
            right: true,
            cell: (a) =>
              a.status === 'marked' ? (
                <>
                  {marks(a.score)} of {marks(a.max_score)} <span className={a.passed ? 'text-ok' : 'text-bad'}>({a.percent}%)</span>
                </>
              ) : a.status === 'requested' && can('exam_request.decide') ? (
                <span className="inline-flex gap-4">
                  <button type="button" className="link" onClick={() => setDeciding({ row: a, approve: true })}>
                    Agree
                  </button>
                  <button type="button" className="link" onClick={() => setRescheduling(a)}>
                    Reschedule
                  </button>
                  <button type="button" className="font-medium text-bad hover:underline" onClick={() => setDeciding({ row: a, approve: false })}>
                    Decline
                  </button>
                </span>
              ) : (a.status === 'approved' || a.status === 'declined' || a.status === 'missed') && can('exam_request.decide') ? (
                <span className="inline-flex gap-4">
                  <button type="button" className="link" onClick={() => setRescheduling(a)}>
                    Reschedule
                  </button>
                  {a.status === 'approved' && (
                    <button type="button" className="font-medium text-bad hover:underline" onClick={() => setDeciding({ row: a, approve: false })}>
                      Decline
                    </button>
                  )}
                </span>
              ) : (
                '–'
              ),
          },
        ]}
        empty={exam.needs_approval ? 'Nobody has asked for a time yet.' : 'Nobody has taken this exam yet.'}
      />
      {deciding && (
        <FormModal
          title={deciding.approve ? `Agree a time with ${deciding.row.student}` : `Decline ${deciding.row.student}?`}
          submit={deciding.approve ? 'Agree' : 'Decline'}
          danger={!deciding.approve}
          values={{ opens_at: deciding.row.opens_at ?? deciding.row.wanted_at, reply: '' }}
          fields={
            deciding.approve
              ? [
                  { name: 'opens_at', label: 'They can start from', type: 'datetime', required: true, help: 'They must start within 30 minutes of this.' },
                  { name: 'reply', label: 'Message to the student' },
                ]
              : [{ name: 'reply', label: 'Reason', required: true, help: 'The student sees this, and can ask for another time.' }]
          }
          onClose={() => setDeciding(null)}
          onSubmit={async (data: Record<string, unknown>) => {
            await api.post(`/attempts/${deciding.row.id}/decide/`, { ...data, approve: deciding.approve })
            setDeciding(null)
            await saved(deciding.approve ? 'Time agreed' : 'Declined')
          }}
        />
      )}
      {rescheduling && (
        <FormModal
          title={`Reschedule exam for ${rescheduling.student}`}
          submit="Reschedule"
          values={{ opens_at: rescheduling.opens_at ?? rescheduling.wanted_at, reply: '' }}
          fields={[
            { name: 'opens_at', label: 'New start time', type: 'datetime', required: true, help: 'They must start within 30 minutes of this.' },
            { name: 'reply', label: 'Message to the student' },
          ]}
          onClose={() => setRescheduling(null)}
          onSubmit={async (data: Record<string, unknown>) => {
            await api.post(`/attempts/${rescheduling.id}/reschedule/`, data)
            setRescheduling(null)
            await saved('Exam rescheduled')
          }}
        />
      )}
    </>
  )
}

function ExamActivities({ exam }: { exam: Exam }) {
  return (
    <DataList<ExamActivityRow>
      url={`/exams/${exam.id}/activities/`}
      columns={[
        { head: 'Student', cell: (a) => <span className="font-medium">{a.student}</span> },
        {
          head: 'Activity',
          cell: (a) => (
            <>
              <span>{a.action_label}</span>
              {activitySummary(a) && <p className="text-xs text-ink-2">{activitySummary(a)}</p>}
              {a.note && <p className="text-xs text-ink-2">{a.note}</p>}
            </>
          ),
        },
        { head: 'By', cell: (a) => a.actor || 'System' },
        { head: 'When', right: true, cell: (a) => when(a.created_at) },
      ]}
      empty="No exam activity recorded yet."
    />
  )
}
