import { Link, useParams } from 'react-router'
import { DataList } from '../../components/DataList'
import { PageHead } from '../../components/ui'
import { marks, when } from '../../lib/format'
import type { MyExam } from '../../lib/types'
import { ExamChip, examNext, reattendStatus } from './work'

export default function ExamsPage() {
  const { id } = useParams()
  return (
    <>
      <PageHead title="Exams" note="Each exam opens when you complete its lessons." />
      <DataList<MyExam> url={`/learn/courses/${id}/exams/`} card={(e) => <ExamCard exam={e} to={`/learn/${id}/exams/${e.id}`} />} empty="No exams in this course yet." />
    </>
  )
}

function ExamCard({ exam: e, to }: { exam: MyExam; to: string }) {
  return (
    <Link to={to} className={`card-link flex flex-col`}>
      <div className="flex items-start justify-between gap-3">
        <h2 className="min-w-0 text-base break-words">{e.title}</h2>
        <ExamChip exam={e} />
      </div>
      <p className="mt-1 text-ink-2">
        {e.questions_count} {e.questions_count === 1 ? 'question' : 'questions'}, {marks(e.total_marks)} marks, {e.duration_minutes} min
      </p>
      <p className="mt-1 line-clamp-2 text-xs text-ink-2">Includes {e.lessons.map((l) => l.title).join(', ')}</p>
      <p className="mt-1 text-xs text-ink-2">
        {e.last_attended_at ? `Reattend: ${reattendStatus(e)}` : `Reattend: ${e.reattend_wait_days} days after attempt`}
        {e.can_reschedule ? ` · Reschedule available` : ''}
      </p>
      <p className="mt-auto pt-4">
        {e.best ? (
          <span className={`font-medium ${e.best.passed ? 'text-ok' : 'text-bad'}`}>
            {marks(e.best.score)} of {marks(e.best.max_score)}, {e.best.passed ? 'passed' : 'not passed'}
            {e.can_reattend ? ' · Reattend open' : e.reattend_available_at ? ` · Reattend ${when(e.reattend_available_at)}` : ''}
          </span>
        ) : (
          examNext(e)
        )}
      </p>
    </Link>
  )
}
