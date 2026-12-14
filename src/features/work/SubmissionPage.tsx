import { useState } from 'react'
import { useParams } from 'react-router'
import { Attachments } from '../../components/Attachments'
import { Form, FormModal } from '../../components/Form'
import { RichText } from '../../components/RichText'
import { saved } from '../../components/toast'
import { Badge, Crumb, Loaded, PageHead } from '../../components/ui'
import { api } from '../../lib/api'
import { marks, when } from '../../lib/format'
import { useApi } from '../../lib/query'
import { useCan } from '../../lib/session'
import { CourseNav } from '../courses/CourseNav'
import type { Submission } from '../../lib/types'

/** One student's work: read it and mark it. */
export default function SubmissionPage() {
  const { id, submissionId } = useParams()
  const url = `/submissions/${submissionId}/`
  const query = useApi<Submission>(url)
  const can = useCan()
  const [returning, setReturning] = useState(false)
  return (
    <Loaded query={query}>
      {(s) => (
        <>
          {id === '-' && <CourseNav id={s.course_id} tab="assignments" />}
          <Crumb to={`/courses/${s.course_id}/assignments/${s.assignment_id}`}>{s.assignment}</Crumb>
          <PageHead title={s.student} note={`Handed in ${when(s.submitted_at)}${s.is_late ? ', late' : ''}`}>
            <Badge value={s.status}>{{ submitted: 'To mark', returned: 'Sent back', graded: 'Marked' }[s.status]}</Badge>
          </PageHead>
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="space-y-6">
              <section className="card space-y-4">
                <h2 className="text-lg">Answer</h2>
                <RichText html={s.text} />
                <Attachments files={s.files} />
              </section>
              {s.instructions && (
                <details className="card">
                  <summary className="cursor-pointer font-medium">Instructions</summary>
                  <RichText html={s.instructions} className="mt-3" />
                </details>
              )}
            </div>
            <section className="card lg:sticky lg:top-24">
              <h2 className="mb-3 text-lg">Marks</h2>
              {s.status !== 'returned' && can('assignment.grade') ? (
                <>
                  <Form
                    key={s.id}
                    values={{ marks: s.marks === null ? '' : marks(s.marks), feedback: s.feedback }}
                    fields={[
                      { name: 'marks', label: `Marks out of ${s.max_marks}`, type: 'number', min: 0, step: 'any', required: true },
                      { name: 'feedback', label: 'Feedback', type: 'textarea' },
                    ]}
                    submit="Save marks"
                    onSubmit={async (data) => {
                      await api.post(`${url}grade/`, data)
                      await saved('Marks saved')
                    }}
                  />
                  <button type="button" className="btn-plain mt-2 w-full" onClick={() => setReturning(true)}>
                    Send back to do again
                  </button>
                </>
              ) : (
                <div className="space-y-2">
                  <p>{s.marks === null ? 'Not marked.' : `${marks(s.marks)} of ${s.max_marks}`}</p>
                  {s.feedback && <p className="whitespace-pre-line">{s.feedback}</p>}
                </div>
              )}
            </section>
          </div>
          {returning && (
            <FormModal
              title="Send back?"
              submit="Send back"
              fields={[{ name: 'feedback', label: 'What should change', type: 'textarea', required: true }]}
              onClose={() => setReturning(false)}
              onSubmit={async (data) => {
                await api.post(`${url}send-back/`, data)
                setReturning(false)
                await saved('Sent back')
              }}
            >
              <p>{s.student} can change the answer and hand it in again.</p>
            </FormModal>
          )}
        </>
      )}
    </Loaded>
  )
}
