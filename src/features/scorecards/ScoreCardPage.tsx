import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { FormModal } from '../../components/Form'
import { saved } from '../../components/toast'
import { Crumb, Loaded, PageHead } from '../../components/ui'
import { api } from '../../lib/api'
import { useApi } from '../../lib/query'
import { useCan } from '../../lib/session'
import type { ScoreCard as Card } from '../../lib/types'
import { CourseNav } from '../courses/CourseNav'
import { AssignmentAnswers, ExamAnswers } from './Answers'
import { ScoreCard } from './ScoreCard'

/** One student's score card, for the academy and trainers. */
export default function ScoreCardPage() {
  const { id } = useParams()
  const base = `/scorecards/${id}/`
  const query = useApi<Card>(base)
  const can = useCan()
  const [params] = useSearchParams()
  const view = params.get('view') ?? ''
  const views = [
    ['', 'Marks'],
    ...(can('exam.view') ? [['exams', 'Exam answers']] : []),
    ...(can('assignment.view') ? [['assignments', 'Assignment answers']] : []),
  ]
  const [open, setOpen] = useState<'issue' | 'revoke' | null>(null)
  return (
    <Loaded query={query}>
      {(c) => (
        <>
          <CourseNav id={c.course_id} tab="scorecards" />
          <Crumb to={`/courses/${c.course_id}?tab=scorecards`}>{c.course}: all score cards</Crumb>
          <PageHead title={c.student} note={`Score card for ${c.course}`}>
            {can('progress.view_students') && (
              <Link to={`/courses/${c.course_id}/students/${c.id}`} className="btn-plain">
                Lessons and videos
              </Link>
            )}
          </PageHead>
          <nav aria-label="Score card" className="pills mb-5 w-fit">
            {views.map(([key, label]) => (
              <Link key={key} to={key ? `?view=${key}` : '?'} aria-current={view === key ? 'page' : undefined} className="pill">
                {label}
              </Link>
            ))}
          </nav>
          {view === 'exams' && can('exam.view') && <ExamAnswers card={c} />}
          {view === 'assignments' && can('assignment.view') && <AssignmentAnswers card={c} />}
          {view === '' && <ScoreCard card={c} base={base} waiting="Not issued yet. The student cannot download it." download={can('certificate.view') ? `${base}certificate/` : undefined}>
            {c.certificate
              ? can('certificate.revoke') && (
                  <button type="button" className="btn-plain" onClick={() => setOpen('revoke')}>
                    Take back
                  </button>
                )
              : c.certificate_enabled &&
                can('certificate.issue') && (
                  <button type="button" className="btn-main" onClick={() => setOpen('issue')}>
                    Issue certificate
                  </button>
                )}
          </ScoreCard>}
          {open === 'issue' && (
            <FormModal
              title="Issue certificate?"
              submit="Issue certificate"
              fields={[]}
              onClose={() => setOpen(null)}
              onSubmit={async () => {
                await api.post(`${base}issue/`)
                setOpen(null)
                await saved('Certificate issued')
              }}
            >
              <p>
                {c.student} can download the certificate for {c.course} straight away.
              </p>
              <Unfinished card={c} />
            </FormModal>
          )}
          {open === 'revoke' && (
            <FormModal
              title="Take back this certificate?"
              submit="Take back"
              danger
              fields={[{ name: 'reason', label: 'Reason', required: true, help: 'Kept in the academy’s records.' }]}
              onClose={() => setOpen(null)}
              onSubmit={async (data) => {
                await api.post(`${base}revoke/`, data)
                setOpen(null)
                await saved('Certificate taken back')
              }}
            >
              <p>{c.student} can no longer download it. You can issue a new one later.</p>
            </FormModal>
          )}
        </>
      )}
    </Loaded>
  )
}

/** What the student has not done, so nobody issues a certificate by accident. */
function Unfinished({ card: c }: { card: Card }) {
  const left = c.exams.filter((e) => !e.result?.passed).length
  const notes = [
    ...(c.done < c.total ? [`${c.percent}% of the course is complete`] : []),
    ...(left ? [`${left} of ${c.exams.length} exams not passed`] : []),
  ]
  if (notes.length === 0) return null
  return <p className="mt-3 rounded-lg bg-warn-bg px-4 py-3 text-warn">Please check: {notes.join(', ')}.</p>
}
