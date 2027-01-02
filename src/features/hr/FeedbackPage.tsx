import { DataList } from '../../components/DataList'
import { Badge, PageHead } from '../../components/ui'
import { date } from '../../lib/format'
import { useNew } from '../../lib/hooks'
import { AddButton, Press, useAsk } from './parts'
import { FormModal } from '../../components/Form'
import { saved } from '../../components/toast'
import { api } from '../../lib/api'
import type { Feedback } from './types'

const KINDS = [{ value: 'complaint', label: 'Complaint' }, { value: 'idea', label: 'Idea' }, { value: 'other', label: 'Other' }]
const Words = ({ of: f }: { of: Feedback }) => (
  <>
    <p className="max-w-xl whitespace-pre-line">{f.body}</p>
    {f.answer && <p className="mt-2 max-w-xl border-l-2 border-line pl-3 whitespace-pre-line text-ink-2">{f.answer}</p>}
  </>
)
const State = ({ of: f }: { of: Feedback }) => <><Badge value={f.closed_at ? 'completed' : 'pending'}>{f.closed_at ? 'Closed' : 'Open'}</Badge><p className="mt-1 text-xs text-ink-2">{f.kind_label}, {date(f.created_at)}</p></>

export default function FeedbackPage() {
  const [ask, asked] = useAsk()
  return (
    <>
      <PageHead title="Complaints and ideas" note="What your staff want you to know." />
      <DataList<Feedback>
        url="/hr/feedback/"
        search="Search text"
        kpis={[{ show: 'open', label: 'Open', icon: 'chat', tone: 'warn' }, { show: 'closed', label: 'Closed', icon: 'check', tone: 'ok' }]}
        filters={[{ name: 'kind', label: 'Kind', options: KINDS }]}
        columns={[
          { head: 'From', cell: (f) => (f.employee ? <span className="font-medium">{f.employee}</span> : <span className="text-ink-2">No name given</span>) },
          { head: 'Message', cell: (f) => <Words of={f} /> },
          { head: 'Status', cell: (f) => <State of={f} /> },
          { head: 'Actions', right: true, cell: (f) => <Press about={f.employee || 'no name'} onClick={() => ask({ title: 'Answer', submit: 'Save', url: `/hr/feedback/${f.id}/answer/`, done: 'Saved', values: { answer: f.answer, close: true }, fields: [{ name: 'answer', label: f.employee ? 'Answer, which they will read' : 'Note for HR', type: 'textarea' }, { name: 'close', label: 'This is settled', type: 'checkbox' }], about: <p className="whitespace-pre-line">{f.body}</p> })}>{f.answer ? 'Change' : 'Answer'}</Press> },
        ]}
        empty="Nothing yet."
      />
      {asked}
    </>
  )
}

export function MyFeedback() {
  const [adding, setAdding] = useNew()
  return (
    <>
      <PageHead title="Complaints and ideas" note="Tell HR, with your name or without it.">
        <AddButton onClick={() => setAdding(true)}>Write to HR</AddButton>
      </PageHead>
      <DataList<Feedback> url="/my-hr/feedback/" columns={[{ head: 'Message', cell: (f) => <Words of={f} /> }, { head: 'Status', cell: (f) => <State of={f} /> }]} empty="You have not written anything yet. What you send without your name is not shown here." />
      {adding && (
        <FormModal title="Write to HR" submit="Send" onClose={() => setAdding(false)} values={{ kind: 'complaint', is_anonymous: false }} fields={[{ name: 'kind', label: 'Kind', type: 'select', required: true, options: KINDS }, { name: 'body', label: 'Message', type: 'textarea', required: true }, { name: 'is_anonymous', label: 'Do not say who I am', type: 'checkbox', help: 'Your name is not saved, so HR cannot answer you.' }]}
          onSubmit={async (data) => { await api.post('/my-hr/feedback/', data); setAdding(false); await saved('Sent to HR') }} />
      )}
    </>
  )
}
