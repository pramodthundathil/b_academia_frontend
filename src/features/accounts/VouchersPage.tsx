import type { ReactNode } from 'react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { DataList } from '../../components/DataList'
import { act } from '../../components/toast'
import { Badge, Crumb, Details, Loaded, PageHead, Panel } from '../../components/ui'
import { api } from '../../lib/api'
import { money } from '../../lib/format'
import { useApi } from '../../lib/query'
import { useCan } from '../../lib/session'
import { day } from '../hr/options'
import type { Ask } from '../hr/parts'
import { Files, Steps, useAsk, WHY } from '../hr/parts'
import { TONE, TYPES, VoucherLines } from './parts'
import type { Voucher, VoucherRow } from './types'

const Status = ({ of: v }: { of: VoucherRow }) => <Badge value={TONE[v.status] ?? v.status}>{v.status_label}</Badge>

export default function VouchersPage() {
  const can = useCan()
  return (
    <>
      <PageHead title="Vouchers" note={can('books.view') ? 'Money and adjustments that are typed in by hand. Each one is approved before it is posted.' : 'The vouchers you made.'}>
        {can('voucher.create') && <Link to="/accounts/vouchers/new" className="btn-main">New voucher</Link>}
      </PageHead>
      <DataList<VoucherRow>
        url="/accounts/vouchers/"
        search="Search note, number or reference"
        kpis={[
          { show: 'draft', label: 'Not sent', icon: 'pencil' },
          { show: 'waiting', label: 'Waiting for approval', icon: 'clock', tone: 'warn' },
          { show: 'posted', label: 'Posted', icon: 'check', tone: 'ok' },
          { show: 'undone', label: 'Reversed or cancelled', icon: 'close' },
        ]}
        filters={[{ name: 'type', label: 'Kind', options: TYPES }]}
        columns={[
          { head: 'Voucher', cell: (v) => <><Link to={`/accounts/vouchers/${v.id}`} className="link">{v.note}</Link><p className="text-xs text-ink-2">{[v.type_label, v.number, v.reference].filter(Boolean).join(' · ')}</p></> },
          { head: 'Date', sort: 'day', cell: (v) => day(v.day) },
          { head: 'Amount', sort: 'total', right: true, cell: (v) => <span className="font-medium">{money(v.total)}</span> },
          { head: 'Status', cell: (v) => <><Status of={v} />{v.status === 'waiting' && v.approval && <p className="mt-1 text-xs text-ink-2">With {v.approval.waiting_for}</p>}{v.decision_note && <p className="mt-1 text-xs text-ink-2">{v.decision_note}</p>}</> },
          { head: 'Made by', cell: (v) => v.by || '–' },
        ]}
        empty="No vouchers yet."
      />
    </>
  )
}

export function VoucherPage() {
  const { id } = useParams()
  const [ask, asked] = useAsk()
  return (
    <Loaded query={useApi<Voucher>(`/accounts/vouchers/${id}/`)}>
      {(v) => (
        <>
          <div>
            <Crumb to="/accounts/vouchers">Vouchers</Crumb>
            <PageHead title={<span className="flex flex-wrap items-center gap-4">{v.number || `${v.type_label} voucher`} <Status of={v} /></span>} note={`${day(v.day)}, made by ${v.by}`}>
              <Buttons of={v} ask={ask} />
            </PageHead>
            {v.status === 'returned' && <p className="mb-4 rounded-xl bg-bad-bg px-4 py-3">Sent back: {v.decision_note} Change it and send it again.</p>}
            {(v.status === 'reversed' || v.status === 'cancelled') && v.decision_note && <p className="mb-4 rounded-xl bg-neutral-bg px-4 py-3">{v.status_label}: {v.decision_note}</p>}
            {v.corrects && <p className="mb-4 text-ink-2">This takes the place of <Link to={`/accounts/vouchers/${v.corrects}`} className="link">an earlier voucher</Link>.</p>}
          </div>
          <div className="grid items-start gap-6 lg:grid-cols-[2fr_1fr]">
            <article className="paper card space-y-5 p-5 sm:p-6">
              <div className="flex flex-wrap justify-between gap-3"><h2 className="text-lg">{v.type_label} voucher {v.number}</h2><p className="font-display text-lg font-semibold tabular-nums">{money(v.total)}</p></div>
              <Details items={[['Date', day(v.day)], ['Reference', v.reference], ['Note', v.note]]} />
              <VoucherLines of={v} />
            </article>
            <div className="space-y-6">
              <Attached of={v} />
              {v.approval && <Panel title="Approval" icon="check"><div className="px-5 pt-2 pb-5"><Steps of={v.approval} /></div></Panel>}
            </div>
          </div>
          {asked}
        </>
      )}
    </Loaded>
  )
}

const isOpen = (v: Voucher) => v.status === 'draft' || v.status === 'returned'

function Buttons({ of: v, ask }: { of: Voucher; ask: (a: Ask) => void }): ReactNode {
  const can = useCan()
  const go = useNavigate()
  const url = `/accounts/vouchers/${v.id}`
  const trail = v.approval
  const makes = can('voucher.create')
  const decides = v.status === 'waiting' && trail && (trail.can_act || (trail.is_own && can('voucher.approve')))
  const about = <p>{v.note}, {money(v.total)}.</p>
  return (
    <>
      <button type="button" className="btn-plain" onClick={() => window.print()}>Print</button>
      {makes && (isOpen(v) || v.status === 'waiting') && <button type="button" className="btn-plain" onClick={() => ask({ title: 'Cancel this voucher?', submit: 'Cancel voucher', danger: true, url: `${url}/cancel/`, done: 'Voucher cancelled', about, fields: [{ ...WHY, help: 'It stays in the list with this reason.' }] })}>Cancel voucher</button>}
      {makes && isOpen(v) && (
        <>
          <Link to={`${url}/edit`} className="btn-plain">Change</Link>
          <button type="button" className="btn-main" onClick={() => act(() => api.post(`${url}/submit/`), 'Sent for approval')}>Send for approval</button>
        </>
      )}
      {decides && (
        <>
          <button type="button" className="btn-plain" onClick={() => ask({ title: 'Send it back?', submit: 'Send back', danger: true, url: `/my-hr/approvals/${trail.id}/decline/`, done: 'Voucher sent back', about, fields: [WHY] })}>Send back</button>
          <button type="button" className="btn-main" onClick={() => ask({ title: 'Approve and post?', submit: 'Approve', url: `/my-hr/approvals/${trail.id}/approve/`, done: 'Voucher approved', about: <>{about}<p className="mt-2 text-ink-2">The last approval writes it into the books. After that it can only be reversed.</p></>, fields: [{ name: 'note', label: 'Note' }] })}>Approve</button>
        </>
      )}
      {v.status === 'posted' && can('voucher.approve') && <button type="button" className="btn-plain" onClick={() => ask({ title: 'Reverse this voucher?', submit: 'Reverse', danger: true, url: `${url}/reverse/`, done: 'Voucher reversed', about: <>{about}<p className="mt-2 text-ink-2">An entry the other way round is posted today. Both stay in the books.</p></>, fields: [{ ...WHY, help: 'Kept with the voucher.' }] })}>Reverse</button>}
      {makes && (v.status === 'reversed' || v.status === 'cancelled') && <button type="button" className="btn-main" onClick={() => act(async () => { const { id } = await api.post<Voucher>(`${url}/correct/`); await go(`/accounts/vouchers/${id}/edit`) }, 'A new draft with the same lines')}>Make a corrected one</button>}
    </>
  )
}

function Attached({ of: v }: { of: Voucher }) {
  const [busy, setBusy] = useState(false)
  const url = `/accounts/vouchers/${v.id}/files/`
  const makes = useCan()('voucher.create')
  const open = isOpen(v) && makes
  const add = async (file: File) => {
    setBusy(true)
    const body = new FormData()
    body.append('file', file)
    await act(() => api.post(url, body), 'File added')
    setBusy(false)
  }
  return (
    <Panel title="Bills and proof" icon="file">
      <div className="space-y-4 p-5">
        {open && v.files.length > 0 ? (
          <ul className="space-y-2">{v.files.map((f) => <li key={f.id} className="flex justify-between gap-3"><a href={f.link} target="_blank" rel="noreferrer" className="link min-w-0 break-all">{f.file_name}</a><button type="button" className="font-medium text-bad hover:underline" onClick={() => act(() => api.delete(`${url}${f.id}/`), 'File removed')}>Remove<span className="sr-only"> {f.file_name}</span></button></li>)}</ul>
        ) : <Files rows={v.files} none="No file attached." />}
        {open && <label className="btn-plain w-full cursor-pointer focus-within:ring-2 focus-within:ring-violet">{busy ? 'Uploading…' : 'Add a file'}<input type="file" className="sr-only" disabled={busy} accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx" onChange={(e) => { const [file] = e.target.files ?? []; e.target.value = ''; if (file) void add(file) }} /></label>}
      </div>
    </Panel>
  )
}
