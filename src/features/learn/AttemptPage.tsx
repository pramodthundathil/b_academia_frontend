import { useCallback, useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router'
import { Answer } from '../../components/Answer'
import { Attachments } from '../../components/Attachments'
import { RichText, RichTextEditor } from '../../components/RichText'
import { toast } from '../../components/toast'
import { Badge, Crumb, Loaded } from '../../components/ui'
import { ApiError, api, messageOf } from '../../lib/api'
import { clock, marks } from '../../lib/format'
import { refreshAll, useOnce } from '../../lib/query'
import type { MyPaper } from '../../lib/types'

/** Taking an exam, and the result afterwards. */
export default function AttemptPage() {
  const { id = '', attemptId = '' } = useParams()
  // Never refreshed while it runs: that would replace what the student is typing.
  const query = useOnce<MyPaper>(`/learn/attempts/${attemptId}/`)
  return (
    <div className="mx-auto max-w-3xl">
      <Loaded query={query}>
        {(p) =>
          p.status === 'started' ? (
            <Taking
              paper={p}
              onDone={async () => {
                await refreshAll()
                await query.refetch()
                window.scrollTo(0, 0)
              }}
            />
          ) : (
            <Finished paper={p} courseId={id} />
          )
        }
      </Loaded>
    </div>
  )
}

function Finished({ paper: p, courseId }: { paper: MyPaper; courseId: string }) {
  return (
    <>
      <Crumb to={`/learn/${courseId}/exams/${p.exam_id}`}>{p.exam}</Crumb>
      <section className="card mt-2 mb-4">
        {p.status === 'marked' ? (
          <>
            <h1 className="text-2xl">
              {marks(p.score)} of {marks(p.max_score)} marks
            </h1>
            <p className="mt-1">
              <Badge value={p.passed ? 'completed' : 'overdue'}>
                {p.percent}%, {p.passed ? 'passed' : 'not passed'}
              </Badge>
            </p>
          </>
        ) : (
          <>
            <h1 className="text-2xl">Your exam is handed in</h1>
            <p className="text-ink-2">Your written answers are being marked. The result appears here.</p>
          </>
        )}
      </section>
      <ol className="space-y-4">
        {p.questions.map((q, i) => (
          <li key={q.id} className="card">
            <Answer question={q} number={i + 1} />
            {q.comment && <p className="mt-3 rounded-lg bg-canvas px-3 py-2 whitespace-pre-line">{q.comment}</p>}
          </li>
        ))}
      </ol>
    </>
  )
}

type Given = Record<string, { chosen: number[]; text: string }>

function Taking({ paper, onDone }: { paper: MyPaper; onDone: () => Promise<void> }) {
  const url = `/learn/attempts/${paper.id}/`
  const [given, setGiven] = useState<Given>(() => Object.fromEntries(paper.questions.map((q) => [q.id, { chosen: q.chosen, text: q.text }])))
  const [files, setFiles] = useState(() => Object.fromEntries(paper.questions.map((q) => [q.id, q.files])))
  const [state, setState] = useState<'saved' | 'saving' | 'unsaved'>('saved')
  const [finishing, setFinishing] = useState(false)
  const [ends] = useState(() => Date.now() + paper.seconds_left * 1000)
  const left = useCountdown(ends)

  const latest = useRef(given)
  const changed = useRef(new Set<string>())
  const sending = useRef<Promise<void> | null>(null)

  /** Send everything that has changed. One at a time, so an older answer never lands last. */
  const save = useCallback(async () => {
    while (sending.current) await sending.current
    const ids = [...changed.current]
    if (!ids.length) return
    changed.current.clear()
    setState('saving')
    const work = api.put<void>(url, { answers: ids.map((question) => ({ question, ...latest.current[question] })) })
    sending.current = work.then(
      () => {},
      () => {},
    )
    try {
      await work
      setState(changed.current.size ? 'unsaved' : 'saved')
    } catch (error) {
      for (const id of ids) changed.current.add(id)
      setState('unsaved')
      throw error
    } finally {
      sending.current = null
    }
  }, [url])

  const answer = (id: string, part: Partial<Given[string]>) => {
    latest.current = { ...latest.current, [id]: { ...latest.current[id], ...part } }
    changed.current.add(id)
    setGiven(latest.current)
    setState('unsaved')
  }

  // Save a moment after the last change, and keep trying if the connection drops.
  const over = left === 0
  const finish = useCallback(
    async (timeUp: boolean) => {
      setFinishing(true)
      try {
        // When time is up the server may already have closed it; what was saved still counts.
        await save().catch((error) => {
          if (!timeUp) throw error
        })
        await api.post(`${url}submit/`)
        toast(timeUp ? 'Time is up. Your exam is handed in.' : 'Your exam is handed in.')
        await onDone()
      } catch (error) {
        toast(messageOf(error), true)
        setFinishing(false)
      }
    },
    [save, url, onDone],
  )
  useEffect(() => {
    const soon = setTimeout(() => void save().catch(() => {}), 1500)
    return () => clearTimeout(soon)
  }, [given, save])
  useEffect(() => {
    const again = setInterval(
      () =>
        void save().catch((error) => {
          // Closed on the server, for example handed in from another tab.
          if (error instanceof ApiError && error.status === 409) void onDone()
        }),
      10_000,
    )
    return () => clearInterval(again)
  }, [save, onDone])

  const ended = useRef(false)
  useEffect(() => {
    if (!over || ended.current) return
    ended.current = true
    void finish(true)
  }, [over, finish])

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (changed.current.size) e.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    return () => {
      window.removeEventListener('beforeunload', warn)
      void save().catch(() => {}) // leaving for another screen
    }
  }, [save])

  const isDone = (id: string) => given[id].chosen.length > 0 || /[^\s]/.test(given[id].text.replace(/<[^>]+>|&nbsp;/g, '')) || files[id].length > 0
  const empty = paper.questions.filter((q) => !isDone(q.id)).length
  const handIn = () => {
    const ask = empty ? `${empty} ${empty === 1 ? 'question is' : 'questions are'} not answered. Hand in anyway?` : 'Hand in your exam? You cannot change it afterwards.'
    if (window.confirm(ask)) void finish(false)
  }

  return (
    <>
      <header className="sticky top-32 z-20 max-md:top-44 mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-card border border-line bg-white px-4 py-3 shadow-sm">
        <h1 className="min-w-0 text-lg break-words">{paper.exam}</h1>
        <span className="flex items-center gap-4">
          <span role="status" className={`text-xs ${state === 'unsaved' ? 'text-warn' : 'text-ink-2'}`}>
            {{ saved: 'All answers saved', saving: 'Saving…', unsaved: 'Not saved yet' }[state]}
          </span>
          <span role="timer" aria-label="Time left" className={`font-display text-lg font-semibold tabular-nums ${left < 300 ? 'text-bad' : ''}`}>
            {clock(left)}
          </span>
        </span>
      </header>
      {paper.instructions && (
        <section className="card mb-4">
          <RichText html={paper.instructions} />
        </section>
      )}
      <nav aria-label="Questions" className="mb-4 flex flex-wrap gap-2">
        {paper.questions.map((q, i) => (
          <a key={q.id} href={`#q${i + 1}`} aria-label={`Question ${i + 1}, ${isDone(q.id) ? 'answered' : 'not answered'}`} className={`flex size-9 items-center justify-center rounded-lg border font-medium ${isDone(q.id) ? 'border-transparent bg-ok-bg text-ok' : 'border-line bg-white'}`}>
            {i + 1}
          </a>
        ))}
      </nav>
      <fieldset disabled={finishing || over} className="space-y-4">
        {paper.questions.map((q, i) => (
          <section key={q.id} id={`q${i + 1}`} className="card scroll-mt-48 max-md:scroll-mt-64">
            <p className="mb-2 text-xs text-ink-2">
              Question {i + 1} of {paper.questions.length}. {marks(q.marks)} {Number(q.marks) === 1 ? 'mark' : 'marks'}
              {Number(q.negative_marks) > 0 && `, ${marks(q.negative_marks)} off if wrong`}
              {q.kind === 'multiple' && '. Choose every right answer.'}
            </p>
            <RichText html={q.prompt} />
            {q.kind === 'text' ? (
              <div className="mt-3 space-y-3">
                <RichTextEditor small label={`Answer to question ${i + 1}`} value={given[q.id].text} onChange={(text) => answer(q.id, { text })} disabled={finishing || over} />
                <Attachments files={files[q.id]} url={`${url}files/`} about={{ question: q.id }} onChange={(now) => setFiles((old) => ({ ...old, [q.id]: now }))} />
              </div>
            ) : (
              <div role={q.kind === 'single' ? 'radiogroup' : 'group'} aria-label={`Question ${i + 1}`} className="mt-3 space-y-2">
                {q.options.map((text, n) => {
                  const { chosen } = given[q.id]
                  const on = chosen.includes(n)
                  return (
                    <label key={text} className={`flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 ${on ? 'border-violet bg-lilac' : 'border-line hover:bg-canvas'}`}>
                      <input type={q.kind === 'single' ? 'radio' : 'checkbox'} name={q.id} className="size-4 shrink-0 accent-violet" checked={on} onChange={() => answer(q.id, { chosen: q.kind === 'single' ? [n] : on ? chosen.filter((x) => x !== n) : [...chosen, n] })} />
                      <span className="min-w-0 break-words">{text}</span>
                    </label>
                  )
                })}
                {q.kind === 'single' && given[q.id].chosen.length > 0 && (
                  <button type="button" className="link text-xs" onClick={() => answer(q.id, { chosen: [] })}>
                    Clear answer
                  </button>
                )}
              </div>
            )}
          </section>
        ))}
        <button type="button" className="btn-main w-full" onClick={handIn}>
          {finishing ? 'Handing in…' : 'Hand in exam'}
        </button>
      </fieldset>
    </>
  )
}

/** Whole seconds until then. */
function useCountdown(ends: number): number {
  const [left, setLeft] = useState(() => Math.max(0, Math.ceil((ends - Date.now()) / 1000)))
  useEffect(() => {
    const tick = setInterval(() => setLeft(Math.max(0, Math.ceil((ends - Date.now()) / 1000))), 500)
    return () => clearInterval(tick)
  }, [ends])
  return left
}
