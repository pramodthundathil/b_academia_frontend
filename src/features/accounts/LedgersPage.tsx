import type { ReactNode } from 'react'
import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { DataList } from '../../components/DataList'
import type { Field } from '../../components/Form'
import { FormModal } from '../../components/Form'
import { saved } from '../../components/toast'
import { Crumb, Loaded, PageHead } from '../../components/ui'
import { api } from '../../lib/api'
import { namedChoice } from '../../lib/choices'
import { money } from '../../lib/format'
import { useApi } from '../../lib/query'
import { useCan } from '../../lib/session'
import { Tabs } from '../people/report'
import { day, nulls } from '../hr/options'
import { Actions, AddButton, Press, useAsk } from '../hr/parts'
import { ACTIVE, inUse, NAME } from '../hr/SetUp'
import { ALL_LEDGERS, FileButton, KINDS, Period, side, some, spanText, usePeriod, withPeriod } from './parts'
import type { Ledger, LedgerGroup, Statement, StatementRow } from './types'

const GROUPS = '/accounts/groups/'

export default function LedgersPage() {
  const groups = useSearchParams()[0].get('tab') === 'groups'
  return (
    <>
      <PageHead title="Chart of accounts" note="Every ledger of your books and what it holds now." />
      <Tabs name="Chart of accounts" tabs={[{ key: '', label: 'Ledgers' }, { key: 'groups', label: 'Groups' }]} now={groups ? 'groups' : ''} />
      {groups ? <Groups /> : <Ledgers />}
    </>
  )
}

function Ledgers() {
  const can = useCan()
  const [edit, setEdit] = useState<Ledger | 'new' | null>(null)
  const [ask, asked] = useAsk()
  const manage = can('books.manage')
  const old = edit === 'new' ? null : edit
  const fields: Field[] = [
    { name: 'code', label: 'Code', required: true, help: 'Such as 5120. It decides the order.' },
    NAME,
    ...(old?.is_fixed ? [] : ([
      { name: 'group', label: 'Group', type: 'picker', required: true, source: GROUPS, option: namedChoice, shown: old?.group_name },
      { name: 'money', label: 'Holds money', type: 'select', options: [{ value: 'cash', label: 'Cash' }, { value: 'bank', label: 'Bank account' }], help: 'Only for cash and bank ledgers. Payments are made from these.' },
    ] as Field[])),
    { name: 'description', label: 'Description' },
    ...(old && !old.is_fixed ? [ACTIVE] : []),
  ]
  return (
    <>
      <DataList<Ledger>
        url={ALL_LEDGERS}
        search="Search name or code"
        filters={[{ name: 'kind', label: 'Kind', options: KINDS, isMenu: true }]}
        pickers={[{ name: 'group', label: 'Group', source: GROUPS, option: namedChoice }]}
        action={manage && <AddButton onClick={() => setEdit('new')}>Add ledger</AddButton>}
        columns={[
          { head: 'Ledger', sort: 'name', cell: (l) => <>{can('books.view') ? <Link to={`/accounts/ledgers/${l.id}`} className="link">{l.name}</Link> : <span className="font-medium">{l.name}</span>}{l.description && <p className="text-xs text-ink-2">{l.description}</p>}</> },
          { head: 'Code', sort: 'code', cell: (l) => l.code },
          { head: 'Group', cell: (l) => <><p>{l.group_name}</p><p className="text-xs text-ink-2">{l.kind_label}</p></> },
          { head: 'Balance', right: true, cell: (l) => (l.balance === null ? '–' : <span className="font-medium whitespace-nowrap tabular-nums">{side(l.balance)}</span>) },
          { head: 'Status', cell: inUse },
          ...(manage ? [{ head: 'Actions', right: true, cell: (l: Ledger): ReactNode => <Actions><Press about={l.name} onClick={() => setEdit(l)}>Edit</Press>{!l.is_fixed && <Press bad about={l.name} onClick={() => ask({ title: `Delete ${l.name}?`, submit: 'Delete', danger: true, url: `${ALL_LEDGERS}${l.id}/`, how: 'delete', done: 'Ledger deleted', about: <p>This works only while nothing uses it. Otherwise take it out of use.</p> })}>Delete</Press>}</Actions> }] : []),
        ]}
        empty="No ledgers yet."
      />
      {asked}
      {edit && (
        <FormModal<Record<string, unknown>>
          title={old ? `Edit ${old.name}` : 'Add ledger'}
          submit="Save"
          onClose={() => setEdit(null)}
          values={old ? { ...old } : { money: '' }}
          fields={fields}
          onSubmit={async (data) => {
            const body = Object.fromEntries(fields.map((f) => [f.name, data[f.name] ?? '']))
            await (old ? api.patch(`${ALL_LEDGERS}${old.id}/`, body) : api.post(ALL_LEDGERS, body))
            setEdit(null)
            await saved('Ledger saved')
          }}
        >
          {old?.is_fixed && <p className="text-ink-2">HR and payroll write to this ledger, so only its code and words can change.</p>}
        </FormModal>
      )}
    </>
  )
}

function Groups() {
  const [edit, setEdit] = useState<LedgerGroup | 'new' | null>(null)
  const [ask, asked] = useAsk()
  const manage = useCan()('books.manage')
  const old = edit === 'new' ? null : edit
  return (
    <>
      <DataList<LedgerGroup>
        url={GROUPS}
       
        action={manage && <AddButton onClick={() => setEdit('new')}>Add group</AddButton>}
        columns={[
          { head: 'Group', cell: (g) => <><p className="font-medium">{g.name}</p>{g.parent_name && <p className="text-xs text-ink-2">In {g.parent_name}</p>}</> },
          { head: 'Kind', cell: (g) => g.kind_label },
          { head: 'Ledgers', right: true, cell: (g) => <Link to={`/accounts/ledgers?group=${g.id}`} className="link">{g.ledgers}</Link> },
          ...(manage ? [{ head: 'Actions', right: true, cell: (g: LedgerGroup): ReactNode => <Actions><Press about={g.name} onClick={() => setEdit(g)}>Edit</Press><Press bad about={g.name} onClick={() => ask({ title: `Delete ${g.name}?`, submit: 'Delete', danger: true, url: `${GROUPS}${g.id}/`, how: 'delete', done: 'Group deleted', about: <p>Only an empty group can be deleted.</p> })}>Delete</Press></Actions> }] : []),
        ]}
        empty="No groups yet."
      />
      {asked}
      {edit && (
        <FormModal
          title={old ? `Edit ${old.name}` : 'Add group'}
          submit="Save"
          onClose={() => setEdit(null)}
          values={old ? { name: old.name, kind: old.kind, parent: old.parent ?? '', order: old.order } : { kind: 'expense', order: 100 }}
          fields={[NAME, { name: 'kind', label: 'Kind', type: 'select', required: true, options: KINDS }, { name: 'parent', label: 'Inside', type: 'picker', source: GROUPS, option: namedChoice, none: 'No other group', shown: old?.parent_name }, { name: 'order', label: 'Place in the order', type: 'number', min: 0, step: '1', required: true }]}
          onSubmit={async (data) => {
            const body = nulls(data, 'parent')
            await (old ? api.patch(`${GROUPS}${old.id}/`, body) : api.post(GROUPS, body))
            setEdit(null)
            await saved('Group saved')
          }}
        />
      )}
    </>
  )
}

/** Everything that happened in one ledger, with the balance after each line. */
export function LedgerPage() {
  const { id } = useParams()
  const url = `/accounts/ledgers/${id}/statement/`
  const { query } = usePeriod()
  const path = withPeriod(url, query)
  return (
    <Loaded query={useApi<Statement>(path)}>
      {(s) => (
        <>
          <Crumb to="/accounts/ledgers">Chart of accounts</Crumb>
          <PageHead title={s.ledger.name} note={`${s.ledger.code}, ${s.ledger.group_name}. ${spanText(s.from, s.to)}`} />
          <Period><FileButton path={path} /></Period>
          <dl className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[['Before', side(s.before)], ['Debit', money(s.debit)], ['Credit', money(s.credit)], ['After', side(s.after)]].map(([name, value]) => <div key={name} className="card p-4"><dt className="text-ink-2">{name}</dt><dd className="font-display text-lg font-semibold break-words tabular-nums">{value}</dd></div>)}
          </dl>
          <DataList<StatementRow>
            url={url}
            also={['from', 'to']}
            columns={[
              { head: 'Date', cell: (r) => day(r.date) },
              { head: 'Entry', cell: (r) => <><Link to={`/accounts/entries/${r.entry}`} className="link">{r.note}</Link><p className="text-xs text-ink-2">{[r.code, r.type_label, r.detail].filter(Boolean).join(' · ')}</p></> },
              { head: 'Debit', right: true, cell: (r) => some(r.debit) },
              { head: 'Credit', right: true, cell: (r) => some(r.credit) },
              { head: 'Balance', right: true, cell: (r) => <span className="font-medium whitespace-nowrap">{side(r.balance)}</span> },
            ]}
            empty="Nothing was posted here in these days."
          />
        </>
      )}
    </Loaded>
  )
}
