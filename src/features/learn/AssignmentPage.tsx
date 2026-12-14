import { useState } from 'react'
import { useParams } from 'react-router'
import { Attachments } from '../../components/Attachments'
import { RichText, RichTextEditor } from '../../components/RichText'
import { saved } from '../../components/toast'
import { Crumb, Loaded } from '../../components/ui'
import { api, messageOf } from '../../lib/api'
import { marks, when } from '../../lib/format'
import { useApi } from '../../lib/query'
import type { MyAssignment } from '../../lib/types'
import { AssignmentChip } from './work'

export default function AssignmentPage() {
  const { id, assignmentId } = useParams()
  const query = useApi<MyAssignment>(`/learn/assignments/${assignmentId}/`)
  return (
    <div className="mx-auto max-w-4xl">
      <Crumb to={`/learn/${id}/assignments`}>All assignments</Crumb>
      <Loaded query={query}>
        {(a) => (
          <>
            <header className="mt-2 mb-5">
              <p className="text-ink-2">{[a.subject, a.lesson].filter(Boolean).join(', ')}</p>
              <h1 className="text-2xl break-words">{a.title}</h1>
              <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
                <AssignmentChip assignment={a} />
                <span>{a.marks === null ? `${a.max_marks} marks` : `${marks(a.marks)} of ${a.max_marks} marks`}</span>
                {a.due_at && <span className="text-ink-2">Due {when(a.due_at)}</span>}
              </p>
            </header>
            {a.work.feedback && (a.state === 'returned' || a.state === 'graded') && (
              <section className={`mb-4 rounded-lg px-4 py-3 ${a.state === 'returned' ? 'bg-warn-bg text-warn' : 'bg-ok-bg text-ok'}`}>
                <h2 className="text-base">{a.state === 'returned' ? 'Please do this again' : 'Feedback'}</h2>
                <p className="whitespace-pre-line">{a.work.feedback}</p>
              </section>
            )}
            {a.instructions && (
              <section className="card mb-4">
                <RichText html={a.instructions} />
              </section>
            )}
            {a.state === 'submitted' || a.state === 'graded' || a.state === 'closed' ? <Done assignment={a} /> : <Work key={a.id} assignment={a} />}
          </>
        )}
      </Loaded>
    </div>
  )
}

function Done({ assignment: a }: { assignment: MyAssignment }) {
  if (a.state === 'closed') return <p className="card">The due date has passed, so this can no longer be handed in. Ask your academy if you need help.</p>
  return (
    <section className="card space-y-4">
      <h2 className="text-lg">Your answer</h2>
      <p className="text-ink-2">
        Handed in {when(a.work.submitted_at)}
        {a.work.is_late && ', late'}
      </p>
      <RichText html={a.work.text} />
      <Attachments files={a.work.files} />
    </section>
  )
}

function Work({ assignment: a }: { assignment: MyAssignment }) {
  const url = `/learn/assignments/${a.id}/`
  const [text, setText] = useState(a.work.text)
  const [files, setFiles] = useState(a.work.files)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')

  const send = async (hand_in: boolean) => {
    if (hand_in && !window.confirm('Hand this in? You cannot change it afterwards.')) return
    setBusy(true)
    setProblem('')
    try {
      await api.put(url, { text, hand_in })
      await saved(hand_in ? 'Handed in' : 'Draft saved')
    } catch (error) {
      setProblem(messageOf(error))
    }
    setBusy(false)
  }

  return (
    <section className="card space-y-4">
      <h2 className="text-lg">Your answer</h2>
      {a.answer_type !== 'file' && <RichTextEditor label="Your answer" value={text} onChange={setText} />}
      {a.answer_type !== 'text' && <Attachments files={files} url={`${url}files/`} onChange={setFiles} />}
      {problem && (
        <p role="alert" className="rounded-lg bg-bad-bg px-3 py-2 text-bad">
          {problem}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" className="btn-plain" disabled={busy} onClick={() => send(false)}>
          Save draft
        </button>
        <button type="button" className="btn-main" disabled={busy} onClick={() => send(true)}>
          Hand in
        </button>
      </div>
    </section>
  )
}
