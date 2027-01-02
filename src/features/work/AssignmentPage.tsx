import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { DataList } from '../../components/DataList'
import type { Field } from '../../components/Form'
import { Form, FormModal } from '../../components/Form'
import { RichText } from '../../components/RichText'
import { saved } from '../../components/toast'
import { Badge, Crumb, Loaded, PageHead } from '../../components/ui'
import { api } from '../../lib/api'
import { lessonChoice, subjectChoice } from '../../lib/choices'
import { marks, when } from '../../lib/format'
import { useApi } from '../../lib/query'
import { useCan } from '../../lib/session'
import type { Assignment, SubmissionRow } from '../../lib/types'

/** Make or edit an assignment, and see who has handed it in. */
export default function AssignmentPage() {
  const { id = '', assignmentId = '' } = useParams()
  const [params] = useSearchParams()
  const isNew = assignmentId === 'new'
  const query = useApi<Assignment>(isNew ? null : `/assignments/${assignmentId}/`)
  const from = (useLocation().state as { from?: string } | null)?.from
  const back = from ?? `/courses/${id}?tab=assignments`
  return (
    <div className="mx-auto max-w-4xl">
      <Crumb to={back}>All assignments</Crumb>
      {isNew ? (
        <>
          <PageHead title="Add assignment" />
          <Edit courseId={id} start={{ subject: params.get('subject') ?? '', lesson: params.get('lesson') ?? '' }} />
        </>
      ) : (
        <Loaded query={query}>{(a) => <Existing courseId={id} assignment={a} back={back} />}</Loaded>
      )}
    </div>
  )
}

function Existing({ courseId, assignment: a, back }: { courseId: string; assignment: Assignment; back: string }) {
  const can = useCan()
  const navigate = useNavigate()
  const [deleting, setDeleting] = useState(false)
  const [params] = useSearchParams()
  return (
    <>
      <PageHead title={a.title} note={[a.subject_title, a.lesson_title].filter(Boolean).join(', ')}>
        {can('assignment.update') && (
          <button type="button" className="btn-plain text-bad" onClick={() => setDeleting(true)}>
            Delete
          </button>
        )}
      </PageHead>
      {can('assignment.update') ? (
        <details className="card mb-6" open={a.handed_in === 0 || params.has('edit')}>
          <summary className="cursor-pointer font-medium">Assignment details</summary>
          <div className="mt-4">
            <Edit key={a.id} courseId={courseId} assignment={a} start={{ subject: a.subject, lesson: a.lesson ?? '' }} />
          </div>
        </details>
      ) : (
        <div className="card mb-6">
          <RichText html={a.instructions} />
        </div>
      )}
      <h2 className="mb-3 text-lg">Handed in</h2>
      <DataList<SubmissionRow>
        url="/submissions/"
        fixed={{ assignment: a.id }}
        search="Search students"
        filters={[
          {
            name: 'status',
            label: 'Status',
            options: [
              { value: 'submitted', label: 'To mark' },
              { value: 'returned', label: 'Sent back' },
              { value: 'graded', label: 'Marked' },
            ],
          },
        ]}
        columns={[
          {
            head: 'Student',
            cell: (s) => (
              <Link to={`/courses/${courseId}/submissions/${s.id}`} className="link">
                {s.student}
              </Link>
            ),
          },
          { head: 'Handed in', sort: 'handed_in', cell: (s) => <>{when(s.submitted_at)} {s.is_late && <span className="text-bad">(late)</span>}</> },
          { head: 'Status', cell: (s) => <Badge value={s.status}>{{ submitted: 'To mark', returned: 'Sent back', graded: 'Marked' }[s.status]}</Badge> },
          { head: 'Marks', right: true, cell: (s) => (s.marks === null ? '–' : `${marks(s.marks)} of ${s.max_marks}`) },
        ]}
        empty="Nobody has handed this in yet."
      />
      {deleting && (
        <FormModal
          title={`Delete ${a.title}?`}
          submit="Delete"
          danger
          fields={[]}
          onClose={() => setDeleting(false)}
          onSubmit={async () => {
            await api.delete(`/assignments/${a.id}/`)
            navigate(back)
            await saved('Assignment deleted')
          }}
        >
          <p>This cannot be undone.</p>
        </FormModal>
      )}
    </>
  )
}

type Values = { subject: string; lesson: string }

function Edit({ courseId, assignment, start }: { courseId: string; assignment?: Assignment; start: Values }) {
  const navigate = useNavigate()
  const { state } = useLocation()
  const fields = ({ subject }: Values): Field[] => {
    const within = assignment?.subject ?? subject
    return [
      ...(assignment ? [] : [{ name: 'subject', label: 'Subject', type: 'picker' as const, required: true, source: `/subjects/?course=${courseId}`, option: subjectChoice, clears: ['lesson'], help: 'Students can open the assignment any time while they study this subject.' }]),
      { name: 'title', label: 'Title', required: true },
      { name: 'instructions', label: 'Instructions', type: 'rich' },
      ...(within ? [{ name: 'lesson', label: 'About this lesson', type: 'picker' as const, source: `/lessons/?subject=${within}`, option: lessonChoice, shown: assignment?.lesson_title, none: 'No lesson', help: 'Only a label. The assignment does not wait for the lesson.' }] : []),
      {
        name: 'answer_type',
        label: 'Students hand in',
        type: 'select',
        required: true,
        options: [
          { value: 'both', label: 'A typed answer, files, or both' },
          { value: 'text', label: 'A typed answer' },
          { value: 'file', label: 'Files' },
        ],
      },
      { name: 'max_marks', label: 'Marks', type: 'number', min: 1, required: true },
      { name: 'due_at', label: 'Due', type: 'datetime' },
      { name: 'allow_late', label: 'Accept late work', type: 'checkbox', help: 'It is shown as late.' },
      { name: 'is_published', label: 'Show to students', type: 'checkbox' },
    ]
  }
  return (
    <div className={assignment ? '' : 'card'}>
      <Form
        fields={fields as (v: object) => Field[]}
        values={assignment ? { ...assignment, lesson: assignment.lesson ?? '' } : { answer_type: 'both', max_marks: 100, allow_late: true, is_published: true, due_at: null, ...start }}
        submit={assignment ? 'Save' : 'Add assignment'}
        onSubmit={async (data: Record<string, unknown>) => {
          const body = { ...data, lesson: data.lesson || null }
          if (assignment) {
            await api.patch(`/assignments/${assignment.id}/`, body)
            await saved('Saved')
          } else {
            const made = await api.post<Assignment>('/assignments/', body)
            navigate(`/courses/${courseId}/assignments/${made.id}`, { replace: true, state })
            await saved('Assignment added')
          }
        }}
      />
    </div>
  )
}
