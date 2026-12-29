import type { FormEvent } from 'react'
import { useState } from 'react'
import { useParams } from 'react-router'
import { Answer } from '../../components/Answer'
import { saved, toast } from '../../components/toast'
import { Badge, Crumb, Loaded, PageHead } from '../../components/ui'
import { api, messageOf } from '../../lib/api'
import { marks, when } from '../../lib/format'
import { useApi } from '../../lib/query'
import { useCan } from '../../lib/session'
import type { AttemptDetail } from '../../lib/types'
import { ExamActivityList } from '../learn/work'

/** One student's exam: choices are marked already, written answers are marked here. */
export default function AttemptPage() {
  const { id, attemptId } = useParams()
  const query = useApi<AttemptDetail>(`/attempts/${attemptId}/`)
  return (
    <div className="mx-auto max-w-4xl">
      <Loaded query={query}>
        {(a) => (
          <>
            <Crumb to={`/courses/${id}/exams/${a.exam_id}?view=students`}>{a.exam}</Crumb>
            <PageHead title={a.student} note={`Handed in ${when(a.submitted_at)}`}>
              {a.status === 'marked' ? (
                <Badge value={a.passed ? 'completed' : 'overdue'}>
                  {marks(a.score)} of {marks(a.max_score)}, {a.passed ? 'passed' : 'not passed'}
                </Badge>
              ) : (
                <Badge value="submitted">To mark</Badge>
              )}
            </PageHead>
            <Sheet key={a.id} attempt={a} />
            {a.activities && a.activities.length > 0 && (
              <section className="card mt-6 space-y-3">
                <h2 className="text-lg">Exam activity</h2>
                <ExamActivityList activities={a.activities} />
              </section>
            )}
          </>
        )}
      </Loaded>
    </div>
  )
}

function Sheet({ attempt: a }: { attempt: AttemptDetail }) {
  const can = useCan()
  const written = a.questions.filter((q) => q.kind === 'text')
  const [given, setGiven] = useState(() => Object.fromEntries(written.map((q) => [q.id, { marks: q.got == null ? '' : marks(q.got), comment: q.comment ?? '' }])))
  const [busy, setBusy] = useState(false)
  const mark = can('exam.grade')
  const set = (id: string, part: Partial<{ marks: string; comment: string }>) => setGiven((old) => ({ ...old, [id]: { ...old[id], ...part } }))

  const save = async (e: FormEvent) => {
    e.preventDefault()
    const answers = Object.entries(given).flatMap(([question, g]) => (g.marks === '' ? [] : [{ question, ...g }]))
    if (!answers.length) return toast('Give marks first.', true)
    setBusy(true)
    try {
      const { status } = await api.post<AttemptDetail>(`/attempts/${a.id}/mark/`, { answers })
      await saved(status === 'marked' ? 'Marks saved. The student can see the result.' : 'Marks saved. Some answers still need marks.')
    } catch (error) {
      toast(messageOf(error), true)
    }
    setBusy(false)
  }

  return (
    <form onSubmit={save} className="space-y-4">
      {a.questions.map((q, i) => (
        <section key={q.id} className="card">
          <Answer question={q} number={i + 1} />
          {q.kind === 'text' &&
            (mark ? (
              <div className="mt-4 flex flex-wrap gap-4 border-t border-line pt-4">
                <label>
                  <span className="mb-1 block font-medium">Marks out of {marks(q.marks)}</span>
                  <input type="number" min="0" max={q.marks} step="any" className="input w-28" value={given[q.id].marks} onChange={(e) => set(q.id, { marks: e.target.value })} />
                </label>
                <label className="min-w-60 flex-1">
                  <span className="mb-1 block font-medium">Comment</span>
                  <input className="input" maxLength={2000} value={given[q.id].comment} onChange={(e) => set(q.id, { comment: e.target.value })} />
                </label>
              </div>
            ) : (
              q.comment && <p className="mt-3 whitespace-pre-line">{q.comment}</p>
            ))}
        </section>
      ))}
      {mark && written.length > 0 && (
        <button className="btn-main" disabled={busy}>
          {busy ? 'Please wait…' : 'Save marks'}
        </button>
      )}
    </form>
  )
}
