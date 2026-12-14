import { Link, useParams } from 'react-router'
import { Bar, Ring } from '../../components/Progress'
import { PageHead } from '../../components/ui'
import { useApi } from '../../lib/query'
import type { MyMarks } from '../../lib/types'
import { Marks } from '../scorecards/ScoreCard'
import { History } from './History'
import { useCourse } from './LearnLayout'

export default function MyProgressPage() {
  const { id } = useParams()
  const c = useCourse()
  return (
    <>
      <PageHead title="My progress" />
      <section className="card mb-6 flex flex-wrap items-center gap-6">
        <Ring percent={c.percent} label="Course progress" size={96} />
        <ul className="min-w-0 flex-1 basis-64 space-y-3">
          {c.subjects.map((s) => (
            <li key={s.id}>
              <p className="mb-1 flex justify-between gap-3">
                <Link to={`/learn/${id}/subjects/${s.id}`} className="link min-w-0 break-words">
                  {s.title}
                </Link>
                <span>{s.percent}%</span>
              </p>
              <Bar percent={s.percent} label={s.title} />
            </li>
          ))}
        </ul>
      </section>
      <ScoreCard courseId={id!} />
      <h2 className="mb-3 text-lg">What I watched and read</h2>
      <History url={`/learn/courses/${id}/history/`} to={(topicId) => `/learn/${id}/topics/${topicId}`} empty="Nothing yet. Videos you watch and files you open appear here." />
    </>
  )
}

/** Marks for every exam, and for the assignments of each subject. */
function ScoreCard({ courseId }: { courseId: string }) {
  const { data } = useApi<MyMarks>(`/learn/courses/${courseId}/marks/`)
  if (!data || data.exams.length + data.assignments.length === 0) return null
  return (
    <section className="card mb-6">
      <h2 className="mb-3 text-lg">Score card</h2>
      <Marks data={data} examTo={(id) => `/learn/${courseId}/exams/${id}`} />
    </section>
  )
}
