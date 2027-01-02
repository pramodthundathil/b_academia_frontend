import { Link, useNavigate, useParams } from 'react-router'
import { DataList, type Column } from '../../components/DataList'
import { FormModal } from '../../components/Form'
import { RichText } from '../../components/RichText'
import { act, saved } from '../../components/toast'
import { Badge, Crumb, Loaded, PageHead } from '../../components/ui'
import { api } from '../../lib/api'
import { date, when } from '../../lib/format'
import { useNew } from '../../lib/hooks'
import { useApi } from '../../lib/query'
import { departmentField, PAPERS, toForm } from './options'
import { AddButton, Files, useAsk } from './parts'
import type { Notice, NoticeRow, Reader } from './types'

const KINDS = [{ value: 'news', label: 'Announcement' }, { value: 'circular', label: 'Circular' }, { value: 'policy', label: 'Policy' }]
const columns = (base: string): Column<NoticeRow>[] => [
  { head: 'Title', cell: (n) => <><Link to={`${base}/${n.id}`} className={n.is_read === false ? 'link font-semibold' : 'link'}>{n.title}</Link><p className="text-xs text-ink-2">{n.kind_label}, for {n.department || 'everyone'}</p></> },
  { head: 'Date', cell: (n) => <><p>{date(n.created_at)}</p><p className="text-xs text-ink-2">{n.by}</p></> },
]

export default function NoticesPage() {
  const [adding, setAdding] = useNew()
  const go = useNavigate()
  return (
    <>
      <PageHead title="Notices and policies" note="Announcements, circulars and policies for your staff, and who has read them.">
        <AddButton onClick={() => setAdding(true)}>New notice</AddButton>
      </PageHead>
      <DataList<NoticeRow>
        url="/hr/notices/"
        search="Search title"
        filters={[{ name: 'kind', label: 'Kind', options: KINDS }]}
        columns={[...columns('/hr/notices'), { head: 'Read by', right: true, cell: (n) => n.read }, { head: 'Agreed', right: true, cell: (n) => (n.must_agree ? n.agreed : '–') }]}
        empty="No notices yet."
      />
      {adding && (
        <FormModal
          title="New notice"
          submit="Publish and tell them"
          onClose={() => setAdding(false)}
          values={{ kind: 'news', must_agree: false }}
          fields={[
            { name: 'kind', label: 'Kind', type: 'select', required: true, options: KINDS },
            { name: 'title', label: 'Title', required: true },
            { name: 'body', label: 'Text', type: 'rich' },
            { name: 'files', label: 'Files', type: 'file', accept: PAPERS, multiple: true },
            { ...departmentField, label: 'For which department', none: 'Everyone' },
            { name: 'must_agree', label: 'They must say that they agree', type: 'checkbox' },
          ]}
          onSubmit={async (data) => {
            const made = await api.post<Notice>('/hr/notices/', toForm(data))
            await saved('Notice published')
            void go(`/hr/notices/${made.id}`)
          }}
        />
      )}
    </>
  )
}

const Body = ({ of: n }: { of: Notice }) => (
  <div className="card mb-6 max-w-3xl space-y-5">
    <RichText html={n.body} />
    {n.files.length > 0 && <Files rows={n.files} none="" />}
  </div>
)

export function NoticePage() {
  const { id } = useParams()
  const go = useNavigate()
  const [ask, asked] = useAsk()
  return (
    <Loaded query={useApi<Notice>(`/hr/notices/${id}/`)}>
      {(n) => (
        <>
          <Crumb to="/hr/notices">Notices and policies</Crumb>
          <PageHead title={n.title} note={`${n.kind_label} for ${n.department || 'everyone'}, ${date(n.created_at)}`}>
            <button type="button" className="btn-plain" onClick={() => ask({ title: 'Delete notice?', submit: 'Delete', danger: true, url: `/hr/notices/${n.id}/`, how: 'delete', done: 'Notice deleted', then: () => go('/hr/notices'), about: <p>Nobody can read it any more, and who agreed is forgotten.</p> })}>Delete</button>
          </PageHead>
          <Body of={n} />
          <h2 className="mb-3 text-lg">Who has read it</h2>
          <DataList<Reader>
            url={`/hr/notices/${n.id}/readers/`}
            filters={[{ name: 'show', label: 'Show', options: [{ value: 'missing', label: n.must_agree ? 'Not agreed yet' : 'Not read yet' }] }]}
            columns={[{ head: 'Employee', cell: (r) => <><p className="font-medium">{r.name}</p><p className="text-xs text-ink-2">{r.code}</p></> }, { head: 'Read', cell: (r) => when(r.read_at) }, ...(n.must_agree ? [{ head: 'Agreed', cell: (r: Reader) => when(r.agreed_at) }] : [])]}
            empty="Nobody."
          />
          {asked}
        </>
      )}
    </Loaded>
  )
}

export const MyNotices = () => (
  <>
    <PageHead title="Notices and policies" />
    <DataList<NoticeRow>
      url="/my-hr/notices/"
      search="Search title"
      kpis={[{ show: 'unread', label: 'Not read', icon: 'mail', tone: 'warn' }, { show: 'to_agree', label: 'To agree to', icon: 'check', tone: 'warn' }, { show: 'policies', label: 'Policies', icon: 'shield' }]}
      columns={[...columns('/my-hr/notices'), { head: 'Status', cell: (n) => (n.must_agree ? <Badge value={n.agreed_at ? 'approved' : 'pending'}>{n.agreed_at ? 'You agreed' : 'Please agree'}</Badge> : <Badge value={n.is_read ? 'ended' : 'pending'}>{n.is_read ? 'Read' : 'New'}</Badge>) }]}
      empty="No notices yet."
    />
  </>
)

export function MyNotice() {
  const { id } = useParams()
  return (
    <Loaded query={useApi<Notice>(`/my-hr/notices/${id}/`)}>
      {(n) => (
        <>
          <Crumb to="/my-hr/notices">Notices and policies</Crumb>
          <PageHead title={n.title} note={`${n.kind_label}, ${date(n.created_at)}`} />
          <Body of={n} />
          {n.must_agree && (n.agreed_at ? <p className="font-medium text-ok">You agreed on {when(n.agreed_at)}.</p> : <button type="button" className="btn-main" onClick={() => act(() => api.post(`/my-hr/notices/${n.id}/agree/`), 'Thank you')}>I have read this and agree</button>)}
        </>
      )}
    </Loaded>
  )
}
