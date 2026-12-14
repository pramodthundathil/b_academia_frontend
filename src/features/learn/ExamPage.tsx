import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Form } from '../../components/Form'
import { StateMark } from '../../components/Progress'
import { RichText } from '../../components/RichText'
import { act, saved, toast } from '../../components/toast'
import { Crumb, Details, Loaded } from '../../components/ui'
import { api, messageOf } from '../../lib/api'
import { marks } from '../../lib/format'
import { useApi } from '../../lib/query'
import type { MyExam } from '../../lib/types'
import { useCourse } from './LearnLayout'
import { ExamChip, examNext } from './work'

/** One exam: what it covers, what has to be done first, and the button to start. */
export default function ExamPage() {
  const { id, examId } = useParams()
  const query = useApi<MyExam>(`/learn/exams/${examId}/`)
  return (
    <div className="mx-auto max-w-3xl">
      <Crumb to={`/learn/${id}/exams`}>All exams</Crumb>
      <Loaded query={query}>
        {(e) => (
          <>
            <header className="mt-2 mb-5 flex flex-wrap items-center gap-3">
              <h1 className="text-2xl break-words">{e.title}</h1>
              <ExamChip exam={e} />
            </header>
            <Result exam={e} courseId={id!} />
            <section className="card mb-4 space-y-4">
              <Details
                items={[
                  ['Questions', `${e.questions_count}, for ${marks(e.total_marks)} marks`],
                  ['Time allowed', `${e.duration_minutes} minutes`],
                  ['Pass mark', `${e.pass_percentage}%`],
                  ['Times you can take it', e.max_attempts === 1 ? 'Once' : `${e.max_attempts} (${e.used} used)`],
                ]}
              />
              <RichText html={e.instructions} />
            </section>
            <Lessons exam={e} courseId={id!} />
            <Next exam={e} courseId={id!} />
          </>
        )}
      </Loaded>
    </div>
  )
}

function Result({ exam: e, courseId }: { exam: MyExam; courseId: string }) {
  if (!e.last || e.state === 'in_progress') return null
  const shown = e.best ?? e.last
  return (
    <section className="card mb-4 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 className="text-lg">{e.best ? `${marks(e.best.score)} of ${marks(e.best.max_score)} marks` : 'Waiting to be marked'}</h2>
        {e.best && (
          <p className={e.best.passed ? 'text-ok' : 'text-bad'}>
            {e.best.percent}%, {e.best.passed ? 'passed' : 'not passed'}
          </p>
        )}
        {e.state === 'awaiting' && <p className="text-ink-2">Your written answers are being marked.</p>}
      </div>
      {e.best && (
        <Link to={`/learn/${courseId}/attempts/${shown.id}`} className="btn-plain">
          See your answers
        </Link>
      )}
    </section>
  )
}

/** The lessons in this exam, with a tick beside the ones already finished. */
function Lessons({ exam, courseId }: { exam: MyExam; courseId: string }) {
  const course = useCourse()
  const missing = new Set(exam.missing.map((m) => m.id))
  return (
    <section className="card mb-4">
      <h2 className="text-lg">Lessons in this exam</h2>
      {missing.size > 0 && <p className="text-ink-2">Complete them all to open the exam.</p>}
      <ul className="divide-y divide-line">
        {exam.lessons.map((l) => {
          const subject = course.subjects.find((s) => s.lessons.some((x) => x.id === l.id))
          if (!subject) return null // hidden by the academy
          const state = subject.lessons.find((x) => x.id === l.id)!.state
          const done = !missing.has(l.id)
          return (
            <li key={l.id} className="flex items-center gap-3 py-3">
              <StateMark state={exam.state === 'locked' && !done ? state : 'completed'} small />
              <span className="min-w-0 flex-1 break-words">
                {l.title} <span className="text-ink-2">({l.subject})</span>
              </span>
              {exam.state === 'locked' && !done && (
                <Link to={`/learn/${courseId}/subjects/${subject.id}`} className="link">
                  Go to lesson
                </Link>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function Next({ exam: e, courseId }: { exam: MyExam; courseId: string }) {
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const url = `/learn/exams/${e.id}/`

  const start = async () => {
    const ask = `You have ${e.duration_minutes} minutes once you start, and the clock does not stop. Start now?`
    if (e.state !== 'in_progress' && !window.confirm(ask)) return
    setBusy(true)
    try {
      const { id } = await api.post<{ id: string }>(`${url}start/`)
      navigate(`/learn/${courseId}/attempts/${id}`)
    } catch (error) {
      toast(messageOf(error), true)
      setBusy(false)
    }
  }

  if (e.state === 'finished' || e.state === 'awaiting' || (e.state === 'locked' && e.missing.length > 0)) return null
  return (
    <section className="card space-y-4">
      <p>{examNext(e)}</p>
      {e.attempt?.reply && (e.state === 'scheduled' || e.state === 'ready') && <p className="text-ink-2">{e.attempt.reply}</p>}
      {(e.can_start || e.state === 'in_progress') && (
        <button type="button" className="btn-main" disabled={busy} onClick={start}>
          {e.state === 'in_progress' ? 'Carry on' : e.used ? 'Take it again' : 'Start exam'}
        </button>
      )}
      {e.can_request && (
        <Form
          fields={[
            { name: 'wanted_at', label: 'When would you like to take it?', type: 'datetime', required: true },
            { name: 'note', label: 'Message', help: 'For example, why you need this time.' },
          ]}
          values={{ wanted_at: null, note: '' }}
          submit="Ask for this time"
          onSubmit={async (data) => {
            await api.post(`${url}request/`, data)
            await saved('Request sent')
          }}
        />
      )}
      {(e.state === 'requested' || e.state === 'scheduled') && (
        <button type="button" className="btn-plain" onClick={() => act(() => api.delete(`${url}request/`), 'Request cancelled')}>
          Cancel and choose another time
        </button>
      )}
    </section>
  )
}
