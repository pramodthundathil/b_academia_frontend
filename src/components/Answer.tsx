import { marks } from '../lib/format'
import type { Answered } from '../lib/types'
import { Attachments } from './Attachments'
import { Icon } from './icons'
import { RichText } from './RichText'

/** A question with the answer a student gave. Right answers show only to the people marking. */
export function Answer({ question: q, number }: { question: Answered; number: number }) {
  const got = q.got === undefined ? null : q.got
  return (
    <>
      <p className="mb-2 text-xs text-ink-2">
        Question {number}. {got !== null && `${marks(got)} of `}
        {marks(q.marks)} {Number(q.marks) === 1 ? 'mark' : 'marks'}
      </p>
      <RichText html={q.prompt} />
      {q.kind === 'text' ? (
        <div className="mt-3 space-y-3 border-l-2 border-line pl-4">
          {q.text ? <RichText html={q.text} /> : q.files.length === 0 && <p className="text-ink-2">No answer.</p>}
          <Attachments files={q.files} />
        </div>
      ) : (
        <ul className="mt-3 space-y-1">
          {q.options.map((text, n) => {
            const chose = q.chosen.includes(n)
            const right = q.correct?.includes(n)
            return (
              <li key={text} className={`flex items-center gap-2 rounded-lg px-2 py-1 ${chose ? 'bg-lilac' : ''}`}>
                <span className="size-4 shrink-0">{right && <Icon name="check" className="size-4 text-ok" />}</span>
                <span className="min-w-0 flex-1 break-words">{text}</span>
                <span className="text-xs text-ink-2">{[chose && 'Chosen', right && 'Right answer'].filter(Boolean).join(', ')}</span>
              </li>
            )
          })}
          {q.chosen.length === 0 && <li className="text-ink-2">No answer.</li>}
        </ul>
      )}
    </>
  )
}
