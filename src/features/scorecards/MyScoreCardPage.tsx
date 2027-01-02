import { useOutletContext, useParams } from 'react-router'
import { Crumb, Loaded, PageHead } from '../../components/ui'
import { useApi } from '../../lib/query'
import type { LearnCourse, ScoreCard as Card } from '../../lib/types'
import { MyPapers } from './Papers'
import { ScoreCard } from './ScoreCard'

/** A student's own. Opens inside the course, or on its own when access to the course has ended. */
export default function MyScoreCardPage() {
  const { id, enrollmentId } = useParams()
  const course = useOutletContext<LearnCourse | undefined>()
  const base = `/learn/scorecards/${enrollmentId ?? course?.enrollment_id}/`
  const query = useApi<Card>(base)
  return (
    <Loaded query={query}>
      {(c) => (
        <>
          {enrollmentId && (
            <Crumb to="/?all">My courses</Crumb>
          )}
          <PageHead title="Score card" note={c.course} />
          <ScoreCard card={c} base={base} examTo={id ? (exam) => `/learn/${id}/exams/${exam}` : undefined} assignmentTo={id ? (work) => `/learn/${id}/assignments/${work}` : undefined}>
            <MyPapers card={c} base={base} />
          </ScoreCard>
        </>
      )}
    </Loaded>
  )
}
