import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { DataList } from '../../components/DataList'
import type { Field } from '../../components/Form'
import { Form } from '../../components/Form'
import { saved } from '../../components/toast'
import { Badge, Loaded, PageHead, Panel } from '../../components/ui'
import { api, messageOf } from '../../lib/api'
import { money, when } from '../../lib/format'
import { useApi } from '../../lib/query'
import { useCan } from '../../lib/session'
import { ApprovalRules } from '../hr/ApprovalRules'
import { day } from '../hr/options'
import { Actions, Press, useAsk } from '../hr/parts'
import { Tabs } from '../people/report'
import { GstSettings } from './GstSettings'
import type { Books, EntryType, Openings, Year } from './types'

const BOOKS = '/accounts/settings/'
const PREFIXES: [EntryType, string][] = [['payment', 'Payments'], ['receipt', 'Receipts'], ['journal', 'Journals'], ['contra', 'Contras'], ['opening', 'Opening balances'], ['closing', 'Year closings']]
const MONTHS = Array.from({ length: 12 }, (_, n) => ({ value: String(n + 1), label: new Date(Date.UTC(2026, n, 1)).toLocaleDateString('en-IN', { month: 'long', timeZone: 'UTC' }) }))

export default function AccountsSettingsPage() {
  const can = useCan()
  const tabs = [
    ...(can('books.manage') ? [{ key: 'rules', label: 'General' }, { key: 'gst', label: 'GST' }, { key: 'approvals', label: 'Who approves' }] : []),
    ...(can('books.view') ? [{ key: 'openings', label: 'Opening balances' }] : []),
    { key: 'years', label: 'Years and locks' },
  ]
  const wanted = useSearchParams()[0].get('tab')
  const now = tabs.find((t) => t.key === wanted)?.key ?? tabs[0].key
  return (
    <>
      <PageHead title="Accounts settings" />
      <Tabs name="Accounts settings" tabs={tabs} now={now} />
      {now === 'rules' && <General />}
      {now === 'gst' && <GstSettings />}
      {now === 'approvals' && <ApprovalRules url="/accounts/approval-rules/" who="anyone with the permission to approve it in Accounts" />}
      {now === 'openings' && <OpeningBalances />}
      {now === 'years' && <Years />}
    </>
  )
}

function General() {
  const fields: Field[] = [
    { name: 'starts_on', label: 'The books begin on', type: 'date', required: true, help: 'Nothing can be posted before this day. It is fixed once something is posted.' },
    { name: 'year_month', label: 'A financial year begins in', type: 'select', required: true, options: MONTHS, help: 'April for almost everyone in India.' },
    { name: 'pan', label: 'PAN of the academy' },
    { name: 'two_people', label: 'Always two people', type: 'checkbox', help: 'Whoever makes a voucher or asks for a payment can never approve it, even when nobody else is there.' },
    ...PREFIXES.map(([type, name]): Field => ({ name: type, label: `Numbers of ${name.toLowerCase()} begin with`, help: type === 'payment' ? 'Such as PAY, which makes PAY/2026-27/0001.' : undefined })),
  ]
  return (
    <Loaded query={useApi<Books>(BOOKS)}>
      {({ prefixes, ...b }) => (
        <div className="card max-w-2xl p-5 sm:p-6">
          <Form<Record<string, unknown>>
            fields={fields}
            values={{ ...b, ...prefixes, year_month: String(b.year_month) }}
            submit="Save"
            onSubmit={async (d) => {
              await api.patch(BOOKS, { starts_on: d.starts_on, year_month: Number(d.year_month), pan: String(d.pan ?? '').toUpperCase(), two_people: !!d.two_people, prefixes: Object.fromEntries(PREFIXES.map(([t]) => [t, String(d[t] ?? '').toUpperCase()])) })
              await saved('Settings saved')
            }}
          />
        </div>
      )}
    </Loaded>
  )
}

function OpeningBalances() {
  const query = useApi<Openings>('/accounts/openings/')
  return <Loaded query={query}>{(o) => <OpeningForm key={JSON.stringify(o.lines.map((l) => l.amount))} of={o} />}</Loaded>
}

/** What each ledger held on the first day, all in one form so that both sides can be compared. */
function OpeningForm({ of: o }: { of: Openings }) {
  const manage = useCan()('books.manage')
  const lines = o.lines.filter((l) => !l.is_difference)
  const [values, setValues] = useState<Record<string, { debit: string; credit: string }>>(() => Object.fromEntries(lines.map((l) => [l.ledger, { debit: Number(l.amount) > 0 ? l.amount : '', credit: Number(l.amount) < 0 ? l.amount.slice(1) : '' }])))
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const sum = (key: 'debit' | 'credit') => Object.values(values).reduce((n, v) => n + Math.round(Number(v[key] || 0) * 100), 0)
  const gap = sum('debit') - sum('credit')
  const save = async () => {
    setBusy(true)
    setProblem('')
    try {
      await api.put('/accounts/openings/', { lines: Object.entries(values).filter(([, v]) => Number(v.debit) || Number(v.credit)).map(([ledger, v]) => ({ ledger, debit: v.debit || '0', credit: v.credit || '0' })) })
      await saved('Opening balances saved')
    } catch (error) {
      setProblem(messageOf(error))
    }
    setBusy(false)
  }
  return (
    <form className="card max-w-4xl p-5 sm:p-6" onSubmit={(e) => { e.preventDefault(); void save() }}>
      <p className="mb-4 text-ink-2">What each ledger held when your books began, on {day(o.day)}. Take the figures from your last balance sheet. What you own is a debit; what you owe, and your capital, is a credit.</p>
      <div className="divide-y divide-line border-y border-line">
        {lines.map((l, n) => (
          <fieldset key={l.ledger} disabled={!manage} className="grid grid-cols-2 items-center gap-x-3 gap-y-2 py-2.5 sm:grid-cols-[1fr_10rem_10rem]">
            <legend className="sr-only">{l.name}</legend>
            <p className="col-span-2 sm:col-span-1">{l.name}<span className="block text-xs text-ink-2">{l.group}</span></p>
            {(['debit', 'credit'] as const).map((which) => <label key={which}><span className={`text-xs text-ink-2 capitalize ${n ? 'sm:sr-only' : ''}`}>{which}</span><input type="number" min={0} step="0.01" className="input text-right tabular-nums" value={values[l.ledger][which]} onChange={(e) => setValues({ ...values, [l.ledger]: { debit: '', credit: '', [which]: e.target.value } })} /></label>)}
          </fieldset>
        ))}
      </div>
      <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-4 bg-white pt-4 max-lg:bottom-14 max-lg:pb-3">
        <p aria-live="polite" className="tabular-nums">Debit {money(sum('debit') / 100)}, credit {money(sum('credit') / 100)}. {gap ? <span className="font-medium text-warn">They differ by {money(Math.abs(gap) / 100)}, which goes to “Opening balance difference” until you find it.</span> : <span className="font-medium text-ok">Equal.</span>}</p>
        {manage && <button type="submit" className="btn-main" disabled={busy}>{busy ? 'Please wait…' : 'Save opening balances'}</button>}
      </div>
      {problem && <p role="alert" className="mt-4 rounded-xl bg-bad-bg px-4 py-3 text-bad">{problem}</p>}
    </form>
  )
}

function Years() {
  const close = useCan()('books.close')
  const [ask, asked] = useAsk()
  return (
    <div className="space-y-6">
      <Loaded query={useApi<Books>(BOOKS)}>
        {(b) => (
          <Panel title="Locked days" icon="lock" action={close && <span className="flex gap-4"><Press onClick={() => ask({ title: 'Lock days', submit: 'Lock', url: '/accounts/lock/', done: 'Days locked', values: { until: b.locked_until ?? '' }, fields: [{ name: 'until', label: 'Until and including', type: 'date', required: true }, { name: 'note', label: 'Reason', help: 'Needed when you choose an earlier day than now.' }] })}>Lock days</Press>{b.locked_until && <Press bad onClick={() => ask({ title: 'Open all locked days?', submit: 'Open', danger: true, url: '/accounts/lock/', done: 'Days opened', body: (d) => ({ ...d, until: null }), fields: [{ name: 'note', label: 'Reason', required: true }] })}>Open</Press>}</span>}>
            <p className="p-5">{b.locked_until ? <>Nothing can be posted on or before <span className="font-medium">{day(b.locked_until)}</span>.</> : 'No days are locked. Lock a month once you have checked it, so that it cannot change any more.'}</p>
          </Panel>
        )}
      </Loaded>
      <DataList<Year>
        url="/accounts/years/"
       
        columns={[
          { head: 'Financial year', cell: (y) => <span className="font-medium">{y.label}</span> },
          { head: 'Days', cell: (y) => `${day(y.first)} to ${day(y.last)}` },
          { head: 'Status', cell: (y) => <><Badge value={y.closed_at ? 'ended' : 'active'}>{y.closed_at ? 'Closed' : 'Open'}</Badge>{y.closed_at && <p className="mt-1 text-xs text-ink-2">{y.closed_by}, {when(y.closed_at)}</p>}</> },
          {
            head: 'Actions', right: true,
            cell: (y) => close && (
              <Actions>
                {y.closed_at
                  ? <Press bad about={y.label} onClick={() => ask({ title: `Open ${y.label} again?`, submit: 'Open again', danger: true, url: `/accounts/years/${y.id}/reopen/`, done: 'Year opened again', about: <p>Its closing entry is undone, and it has to be closed again after.</p>, fields: [{ name: 'note', label: 'Reason', required: true }] })}>Open again</Press>
                  : <Press about={y.label} onClick={() => ask({ title: `Close ${y.label}?`, submit: 'Close year', url: `/accounts/years/${y.id}/close/`, done: 'Year closed', about: <p>Income and expenses go to retained earnings, and nothing more can be posted in this year. Balances of cash, bank and others go on by themselves.</p> })}>Close</Press>}
              </Actions>
            ),
          },
        ]}
        empty="No years yet."
      />
      {asked}
    </div>
  )
}
