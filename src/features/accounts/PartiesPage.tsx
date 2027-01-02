import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { DataList } from '../../components/DataList'
import type { Field } from '../../components/Form'
import { FormModal } from '../../components/Form'
import { saved } from '../../components/toast'
import { Badge, Crumb, Details, Loaded, PageHead, Panel } from '../../components/ui'
import { api } from '../../lib/api'
import { money } from '../../lib/format'
import { useApi } from '../../lib/query'
import { useCan } from '../../lib/session'
import type { Member } from '../../lib/types'
import { nulls } from '../hr/options'
import { Actions, AddButton, Press, useAsk } from '../hr/parts'
import { ACTIVE, NAME } from '../hr/SetUp'
import { Tabs } from '../people/report'
import { billColumns } from './BillsPage'
import { PAID_COLUMNS } from './PaymentsPage'
import { receivedColumns } from './ReceivedPage'
import type { BillRow, Books, Party, Payment, Received } from './types'

const WORDS = {
  vendor: { url: '/accounts/vendors/', page: '/accounts/vendors', title: 'Vendors', one: 'vendor', note: 'Everyone you buy from, and what you still owe them.', left: 'You owe', manage: 'bill.manage', papers: 'Bills', paid: 'Payments made' },
  customer: { url: '/accounts/customers/', page: '/accounts/customers', title: 'Customers', one: 'customer', note: 'Everyone you send invoices to, and what they still owe you.', left: 'They owe', manage: 'invoice.manage', papers: 'Invoices', paid: 'Payments received' },
}
type Kind = keyof typeof WORDS

function PartyForm({ kind, old, onClose }: { kind: Kind; old: Party | null; onClose: () => void }) {
  const w = WORDS[kind]
  const { data: books } = useApi<Books>('/accounts/settings/')
  const fields: Field[] = [
    ...(kind === 'customer' && !old ? [{ name: 'member', label: 'A student here', type: 'picker', source: '/students/', option: (m: Member) => ({ value: m.id, label: m.full_name, note: m.email }), none: 'Not a student', help: 'Only if you send this invoice to one of your students.' } as Field] : []),
    NAME,
    { name: 'phone', label: 'Phone', type: 'tel' },
    { name: 'email', label: 'Email', type: 'email' },
    { name: 'address', label: 'Address', type: 'textarea' },
    { name: 'gstin', label: 'GSTIN', help: 'Only if they are registered for GST.' },
    { name: 'state', label: 'State', type: 'select', options: books?.states ?? [], help: 'Decides between CGST with SGST, and IGST. A GSTIN says it already.' },
    { name: 'pan', label: 'PAN' },
    { name: 'terms', label: 'Days to pay', type: 'number', min: 0, step: '1', help: `A new ${kind === 'vendor' ? 'bill' : 'invoice'} is due after this many days.` },
    { name: 'note', label: 'Note' },
    ...(old ? [ACTIVE] : []),
  ]
  if (!books) return null // the list of states is part of the form
  return (
    <FormModal<Record<string, unknown>>
      title={old ? `Edit ${old.name}` : `Add ${w.one}`}
      submit="Save"
      fields={fields}
      values={old ? { ...old } : { terms: 0 }}
      onClose={onClose}
      onSubmit={async (d) => {
        const body = nulls(Object.fromEntries(fields.map((f) => [f.name, d[f.name]])), 'member')
        body.terms = Number(d.terms || 0)
        for (const key of ['gstin', 'pan']) body[key] = String(d[key] ?? '').toUpperCase().trim()
        body.state = d.state ?? ''
        await (old ? api.patch(`${w.url}${old.id}/`, body) : api.post(w.url, body))
        onClose()
        await saved('Saved')
      }}
    />
  )
}

function Parties({ kind }: { kind: Kind }) {
  const w = WORDS[kind]
  const manage = useCan()(w.manage)
  const [edit, setEdit] = useState<Party | 'new' | null>(null)
  const [ask, asked] = useAsk()
  return (
    <>
      <PageHead title={w.title} note={w.note} />
      <DataList<Party>
        url={w.url}
        search="Search name, phone or GSTIN"
        action={manage && <AddButton onClick={() => setEdit('new')}>{`Add ${w.one}`}</AddButton>}
        columns={[
          { head: 'Name', sort: 'name', cell: (p) => <><Link to={`${w.page}/${p.id}`} className="link">{p.name}</Link><p className="text-xs text-ink-2">{[p.phone, p.email].filter(Boolean).join(' · ')}</p>{!p.is_active && <Badge value="ended">Not in use</Badge>}</> },
          { head: 'GSTIN', cell: (p) => p.gstin || '–' },
          { head: w.left, sort: 'left', right: true, cell: (p) => <span className="font-medium">{money(p.left ?? 0)}</span> },
          { head: 'Actions', right: true, cell: (p) => manage && <Actions><Press about={p.name} onClick={() => setEdit(p)}>Edit</Press><Press bad about={p.name} onClick={() => ask({ title: `Delete ${p.name}?`, submit: 'Delete', danger: true, how: 'delete', url: `${w.url}${p.id}/`, done: 'Deleted' })}>Delete</Press></Actions> },
        ]}
        empty={`No ${w.title.toLowerCase()} yet.`}
      />
      {edit && <PartyForm kind={kind} old={edit === 'new' ? null : edit} onClose={() => setEdit(null)} />}
      {asked}
    </>
  )
}
export const VendorsPage = () => <Parties kind="vendor" />
export const CustomersPage = () => <Parties kind="customer" />

/** One vendor or customer: what is open, their bills and the money that moved. */
function PartyView({ kind }: { kind: Kind }) {
  const w = WORDS[kind]
  const { id = '' } = useParams()
  const can = useCan()
  const paid = useSearchParams()[0].get('tab') === 'paid'
  const [edit, setEdit] = useState(false)
  const papers = kind === 'vendor' ? 'bills' : 'invoices'
  const seesMoney = kind === 'vendor' ? can('payout.view') : true
  return (
    <Loaded query={useApi<Party>(`${w.url}${id}/`)}>
      {(p) => (
        <>
          <div>
            <Crumb to={w.page}>{w.title}</Crumb>
            <PageHead title={p.name} note={`${w.left} ${money(p.left ?? 0)}`}>
              {can(w.manage) && <button type="button" className="btn-plain" onClick={() => setEdit(true)}>Edit</button>}
              {can(w.manage) && <Link to={`/accounts/${papers}/new?party=${p.id}`} className="btn-main">{kind === 'vendor' ? 'Enter a bill' : 'New invoice'}</Link>}
            </PageHead>
          </div>
          <Panel title="Details" icon="user" className="mb-6"><div className="p-5"><Details items={[['Phone', p.phone], ['Email', p.email], ['Address', p.address], ['GSTIN', p.gstin], ['PAN', p.pan], ['Days to pay', String(p.terms)], ['Note', p.note]]} /></div></Panel>
          {seesMoney && <Tabs name={p.name} tabs={[{ key: '', label: w.papers }, { key: 'paid', label: w.paid }]} now={paid ? 'paid' : ''} />}
          {paid && seesMoney ? (
            kind === 'vendor'
              ? <DataList<Payment> key="paid" url="/accounts/payouts/" fixed={{ kind: 'vendor', vendor: p.id }} columns={PAID_COLUMNS} empty="Nothing was paid yet." />
              : <DataList<Received> key="paid" url="/accounts/received/" fixed={{ party: p.id }} columns={receivedColumns()} empty="Nothing was received yet." />
          ) : <DataList<BillRow> key="papers" url={`/accounts/${papers}/`} fixed={{ party: p.id }} columns={billColumns(kind === 'vendor' ? 'bill' : 'invoice', true)} empty={`No ${papers} yet.`} />}
          {edit && <PartyForm kind={kind} old={p} onClose={() => setEdit(false)} />}
        </>
      )}
    </Loaded>
  )
}
export const VendorPage = () => <PartyView kind="vendor" />
export const CustomerPage = () => <PartyView kind="customer" />
