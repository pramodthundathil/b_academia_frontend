import { Link, useParams, useSearchParams } from 'react-router'
import { Crumb, Loaded, PageHead } from '../../components/ui'
import { useApi } from '../../lib/query'
import { useCan } from '../../lib/session'
import type { ScoreCard as Card } from '../../lib/types'
import { CourseNav } from '../courses/CourseNav'
import { AssignmentAnswers, ExamAnswers } from './Answers'
import { StaffPapers } from './Papers'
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
          {view === '' && (
            <ScoreCard card={c} base={base}>
              <StaffPapers card={c} base={base} />
            </ScoreCard>
          )}
        </>
      )}
    </Loaded>
  )
}
