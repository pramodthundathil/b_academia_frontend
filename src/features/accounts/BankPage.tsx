import { useState } from 'react'
import { Link } from 'react-router'
import { DataList } from '../../components/DataList'
import type { Field } from '../../components/Form'
import { FormModal } from '../../components/Form'
import { saved } from '../../components/toast'
import { Badge, Details, PageHead } from '../../components/ui'
import { api } from '../../lib/api'
import { useCan } from '../../lib/session'
import { AddButton, Press } from '../hr/parts'
import { NAME } from '../hr/SetUp'
import { side } from './parts'
import type { Ledger } from './types'

const BANK: Field[] = [
  { name: 'bank_name', label: 'Bank' },
  { name: 'branch', label: 'Branch' },
  { name: 'account_number', label: 'Account number', help: '6 to 18 digits.' },
  { name: 'ifsc', label: 'IFSC', help: 'Such as FDRL0001234.' },
]

/** Every bank account and cash box, with what the books say is in it. */
export default function BankPage() {
  const can = useCan()
  const compares = can('books.view') || can('bank.match')
  const [edit, setEdit] = useState<Ledger | 'new' | null>(null)
  const old = edit === 'new' ? null : edit
  return (
    <>
      <PageHead title="Bank and cash" note="Your bank accounts and cash, with what the books say is in each.">
        {can('voucher.create') && <Link to="/accounts/vouchers/new?type=contra" className="btn-plain">Move money between them</Link>}
      </PageHead>
      <DataList<Ledger>
        url="/accounts/ledgers/"
        fixed={{ money: '1' }}
        search="Search name"
        action={can('books.manage') && <AddButton onClick={() => setEdit('new')}>Add account</AddButton>}
        card={(l) => (
          <article aria-label={l.name} className="card flex h-full flex-col gap-4 p-5">
            <div className="flex items-start justify-between gap-3">
              <div><h2 className="text-lg">{can('books.view') ? <Link to={`/accounts/ledgers/${l.id}`} className="link">{l.name}</Link> : l.name}</h2><p className="text-ink-2">{l.money === 'cash' ? 'Cash' : 'Bank account'}</p></div>
              {!l.is_active && <Badge value="ended">Not in use</Badge>}
            </div>
            {l.balance !== null && <p className="font-display text-2xl font-semibold tabular-nums">{side(l.balance)}</p>}
            {l.money === 'bank' && l.balance !== null && <Details items={[['Bank', [l.bank_name, l.branch].filter(Boolean).join(', ')], ['Account number', l.account_number], ['IFSC', l.ifsc]]} />}
            <p className="mt-auto flex flex-wrap gap-4 border-t border-line pt-4">{l.money === 'bank' && compares && <Link to={`/accounts/bank/${l.id}`} className="link">Match with the bank<span className="sr-only">: {l.name}</span></Link>}{can('books.view') && <Link to={`/accounts/ledgers/${l.id}`} className="link">See every transaction</Link>}{can('books.manage') && <Press about={l.name} onClick={() => setEdit(l)}>Edit</Press>}</p>
          </article>
        )}
        empty="No bank account yet."
      />
      {edit && (
        <FormModal<Record<string, unknown>>
          title={old ? `Edit ${old.name}` : 'Add account'}
          submit="Save"
          onClose={() => setEdit(null)}
          values={old ? { ...old } : { money: 'bank' }}
          fields={(v) => [
            ...(old ? [] : [{ name: 'money', label: 'Kind', type: 'select', required: true, options: [{ value: 'bank', label: 'Bank account' }, { value: 'cash', label: 'Cash' }] } as Field]),
            { ...NAME, help: 'How you will find it, such as Federal Bank current.' },
            ...((old?.money ?? v.money) === 'cash' ? [] : BANK),
          ]}
          onSubmit={async (d) => {
            const names = [...(old ? [] : ['money']), 'name', ...((old?.money ?? d.money) === 'cash' ? [] : BANK.map((f) => f.name))]
            const body = Object.fromEntries(names.map((n) => [n, String(d[n] ?? '').trim()]))
            if (body.ifsc) body.ifsc = body.ifsc.toUpperCase()
            await (old ? api.patch(`/accounts/ledgers/${old.id}/`, body) : api.post('/accounts/ledgers/bank/', body))
            setEdit(null)
            await saved('Account saved')
          }}
        />
      )}
    </>
  )
}
