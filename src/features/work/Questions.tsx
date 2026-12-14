import type { FormEvent } from 'react'
import { useId, useState } from 'react'
import { Icon } from '../../components/icons'
import { RichText, RichTextEditor } from '../../components/RichText'
import { act, saved } from '../../components/toast'
import { Empty } from '../../components/ui'
import { ApiError, api, messageOf } from '../../lib/api'
import { marks } from '../../lib/format'
import { useCan } from '../../lib/session'
import type { ExamDetail, Question } from '../../lib/types'

const KINDS = { single: 'Choose one answer', multiple: 'Choose several answers', text: 'Written answer' }

/** The questions of an exam, in order. They are fixed once a student has taken it. */
export function Questions({ exam }: { exam: ExamDetail }) {
  const can = useCan()
  const [editing, setEditing] = useState('')
  const edit = can('question.manage') && exam.taken === 0
  const close = () => setEditing('')
  return (
    <div className="space-y-4">
      {exam.taken > 0 && <p className="text-ink-2">Students have taken this exam, so its questions cannot change.</p>}
      {exam.questions.length === 0 && editing !== 'new' && (
        <div className="card">
          <Empty>No questions yet.</Empty>
        </div>
      )}
      <ol className="space-y-4">
        {exam.questions.map((q, i) => (
          <li key={q.id}>
            {editing === q.id ? (
              <Edit examId={exam.id} question={q} onClose={close} />
            ) : (
              <article className="card">
                <header className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-ink-2">
                    Question {i + 1}. {KINDS[q.kind]}. {marks(q.marks)} {Number(q.marks) === 1 ? 'mark' : 'marks'}
                    {Number(q.negative_marks) > 0 && `, ${marks(q.negative_marks)} off if wrong`}
                  </p>
                  {edit && (
                    <span className="flex flex-wrap gap-4">
                      {(['up', 'down'] as const).map((direction) => (
                        <button key={direction} type="button" className="link disabled:opacity-40" disabled={direction === 'up' ? i === 0 : i === exam.questions.length - 1} aria-label={`Move question ${i + 1} ${direction}`} onClick={() => act(() => api.post(`/questions/${q.id}/move/`, { direction }), 'Order changed')}>
                          Move {direction}
                        </button>
                      ))}
                      <button type="button" className="link" aria-label={`Edit question ${i + 1}`} onClick={() => setEditing(q.id)}>
                        Edit
                      </button>
                      <button type="button" className="font-medium text-bad hover:underline" aria-label={`Delete question ${i + 1}`} onClick={() => window.confirm('Delete this question?') && act(() => api.delete(`/questions/${q.id}/`), 'Question deleted')}>
                        Delete
                      </button>
                    </span>
                  )}
                </header>
                <RichText html={q.prompt} />
                {q.options.length > 0 && (
                  <ul className="mt-3 space-y-1">
                    {q.options.map((text, n) => (
                      <li key={text} className={`flex items-center gap-2 ${q.correct.includes(n) ? 'font-medium text-ok' : ''}`}>
                        {q.correct.includes(n) ? <Icon name="check" className="size-4" /> : <span className="size-4 shrink-0" />}
                        <span className="min-w-0 break-words">{text}</span>
                        {q.correct.includes(n) && <span className="sr-only">(right answer)</span>}
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            )}
          </li>
        ))}
      </ol>
      {editing === 'new' ? (
        <Edit examId={exam.id} onClose={close} />
      ) : (
        edit && (
          <button type="button" className="btn-main" onClick={() => setEditing('new')}>
            Add question
          </button>
        )
      )}
    </div>
  )
}

const BLANK = { kind: 'single' as Question['kind'], prompt: '', options: ['', '', '', ''], correct: [] as number[], marks: '1', negative_marks: '0' }

function Edit({ examId, question, onClose }: { examId: string; question?: Question; onClose: () => void }) {
  const [q, setQ] = useState(question ? { ...question, marks: marks(question.marks), negative_marks: marks(question.negative_marks) } : BLANK)
  const [problems, setProblems] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const group = useId()
  const change = (part: Partial<typeof BLANK>) => setQ((old) => ({ ...old, ...part }))
  const choice = q.kind !== 'text'

  const tick = (n: number) => {
    if (q.kind === 'single') change({ correct: [n] })
    else change({ correct: q.correct.includes(n) ? q.correct.filter((x) => x !== n) : [...q.correct, n] })
  }
  const removeOption = (n: number) => change({ options: q.options.filter((_, i) => i !== n), correct: q.correct.filter((x) => x !== n).map((x) => (x > n ? x - 1 : x)) })

  const save = async (e: FormEvent) => {
    e.preventDefault()
    // Empty boxes are left out, so the positions of the right answers move up.
    const kept = q.options.map((text, i) => ({ text: text.trim(), right: q.correct.includes(i) })).filter((o) => o.text)
    const body = {
      kind: q.kind,
      prompt: q.prompt,
      marks: q.marks || '0',
      negative_marks: choice ? q.negative_marks || '0' : '0',
      ...(choice && { options: kept.map((o) => o.text), correct: kept.flatMap((o, i) => (o.right ? [i] : [])) }),
    }
    setBusy(true)
    setProblems([])
    try {
      if (question) await api.patch(`/questions/${question.id}/`, body)
      else await api.post('/questions/', { ...body, exam: examId })
      onClose()
      await saved(question ? 'Question saved' : 'Question added')
    } catch (error) {
      setBusy(false)
      const listed = error instanceof ApiError && error.code === 'validation_error'
      setProblems(listed ? Object.entries(error.details).map(([name, text]) => (name === 'prompt' ? 'Type the question.' : [text].flat(2).join(' '))) : [messageOf(error)])
    }
  }

  return (
    <form onSubmit={save} className="card space-y-4 border-violet">
      <label className="block">
        <span className="mb-1 block font-medium">Type of question</span>
        <select className="input" value={q.kind} onChange={(e) => change({ kind: e.target.value as Question['kind'], correct: [], options: q.options.length ? q.options : BLANK.options })}>
          {Object.entries(KINDS).map(([value, name]) => (
            <option key={value} value={value}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <div>
        <p className="mb-1 font-medium">Question</p>
        <RichTextEditor small label="Question" value={q.prompt} onChange={(prompt) => change({ prompt })} />
      </div>
      {choice && (
        <fieldset>
          <legend className="mb-1 font-medium">Choices</legend>
          <p className="mb-2 text-xs text-ink-2">{q.kind === 'single' ? 'Mark the right answer.' : 'Mark every right answer. Students get the marks only if they choose all of them and nothing else.'}</p>
          <ul className="space-y-2">
            {q.options.map((text, n) => (
              <li key={n} className="flex items-center gap-3">
                <input type={q.kind === 'single' ? 'radio' : 'checkbox'} name={group} className="size-4 shrink-0 accent-violet" aria-label={`Choice ${n + 1} is right`} checked={q.correct.includes(n)} onChange={() => tick(n)} />
                <input className="input" aria-label={`Choice ${n + 1}`} placeholder={`Choice ${n + 1}`} maxLength={500} value={text} onChange={(e) => change({ options: q.options.map((o, i) => (i === n ? e.target.value : o)) })} />
                {q.options.length > 2 && (
                  <button type="button" className="text-bad" aria-label={`Remove choice ${n + 1}`} onClick={() => removeOption(n)}>
                    Remove
                  </button>
                )}
              </li>
            ))}
          </ul>
          {q.options.length < 8 && (
            <button type="button" className="link mt-2 min-h-9" onClick={() => change({ options: [...q.options, ''] })}>
              + Add choice
            </button>
          )}
        </fieldset>
      )}
      {!choice && <p className="text-ink-2">Students type an answer and can add files. You mark it yourself.</p>}
      <div className="flex flex-wrap gap-4">
        <label>
          <span className="mb-1 block font-medium">Marks</span>
          <input type="number" min="0" step="any" className="input w-28" value={q.marks} onChange={(e) => change({ marks: e.target.value })} />
        </label>
        {choice && (
          <label>
            <span className="mb-1 block font-medium">Marks off if wrong</span>
            <input type="number" min="0" step="any" className="input w-28" value={q.negative_marks} onChange={(e) => change({ negative_marks: e.target.value })} />
          </label>
        )}
      </div>
      {problems.length > 0 && (
        <div role="alert" className="rounded-lg bg-bad-bg px-3 py-2 text-bad">
          {problems.map((text) => (
            <p key={text}>{text}</p>
          ))}
        </div>
      )}
      <div className="flex justify-end gap-2">
        <button type="button" className="btn-plain" onClick={onClose}>
          Cancel
        </button>
        <button className="btn-main" disabled={busy}>
          {busy ? 'Please wait…' : 'Save question'}
        </button>
      </div>
    </form>
  )
}
