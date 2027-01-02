import { useState } from 'react'
import { Link } from 'react-router'
import { DataList } from '../../components/DataList'
import type { Field } from '../../components/Form'
import { Form, FormModal } from '../../components/Form'
import { saved } from '../../components/toast'
import { Details, Loaded, Panel } from '../../components/ui'
import { api } from '../../lib/api'
import { useApi } from '../../lib/query'
import { ACTIVE, inUse, NAME } from '../hr/SetUp'
import { day, nulls } from '../hr/options'
import { Actions, AddButton, Press, useAsk } from '../hr/parts'
import { percent } from './parts'
import type { Books, TaxCode } from './types'

const BOOKS = '/accounts/settings/'
const CODES = '/accounts/tax-codes/'
const KINDS = [{ value: 'taxable', label: 'Taxable' }, { value: 'nil', label: 'Nil rated' }, { value: 'exempt', label: 'Exempt' }, { value: 'outside', label: 'Outside GST' }]

/** The registration of the academy, and the rates that can be chosen. */
export function GstSettings() {
  return (
    <div className="space-y-6">
      <Loaded query={useApi<Books>(BOOKS)}>{(b) => <Registration of={b} />}</Loaded>
      <Rates />
    </div>
  )
}

function Registration({ of: b }: { of: Books }) {
  const state = b.states.find((s) => s.value === b.state)?.label
  const ready = !!b.gstin && !!b.state
  return (
    <Panel title="Registration" icon="shield" className="max-w-3xl">
      <div className="space-y-5 p-5">
        <Details items={[['GSTIN', b.gstin], ['State', state]]} />
        {!ready && <p className="rounded-xl bg-warn-bg px-4 py-3">Fill in both in <Link to="/settings" className="link">Academy settings</Link> first.</p>}
        <Form<{ gst_from: string; gst_months: string; sac: string }>
          fields={[
            { name: 'gst_from', label: 'Use GST from', type: 'date', help: 'Leave it empty if the academy is not registered. It cannot change once GST is counted.' },
            { name: 'gst_months', label: 'You file', type: 'select', required: true, options: [{ value: '1', label: 'Every month' }, { value: '3', label: 'Every three months (QRMP)' }] },
            { name: 'sac', label: 'Your usual SAC code', help: 'Put on new invoice lines and on student fees. Coaching is often 999293: ask your accountant.' },
          ]}
          values={{ gst_from: b.gst_from ?? '', gst_months: String(b.gst_months), sac: b.sac }}
          submit="Save"
          onSubmit={async (d) => {
            await api.patch(BOOKS, { gst_from: d.gst_from || null, gst_months: Number(d.gst_months), sac: d.sac.trim() })
            await saved('GST settings saved')
          }}
        />
      </div>
    </Panel>
  )
}

function Rates() {
  const [edit, setEdit] = useState<TaxCode | 'new' | null>(null)
  const [ask, asked] = useAsk()
  const old = edit === 'new' ? null : edit
  return (
    <section className="space-y-4">
      <div><h2 className="text-lg">Rates you can choose</h2><p className="max-w-3xl text-ink-2">Check these with your accountant. When a rate changes, give the old one a last day and add a new one.</p></div>
      <DataList<TaxCode>
        url={CODES}
       
        search="Search name"
        action={<AddButton onClick={() => setEdit('new')}>Add rate</AddButton>}
        columns={[
          { head: 'Name', cell: (c) => <span className="font-medium">{c.name}</span> },
          { head: 'Kind', cell: (c) => c.kind_label },
          { head: 'Rate', right: true, cell: (c) => percent(c.rate) },
          { head: 'Days', cell: (c) => (c.first || c.last ? `${c.first ? `from ${day(c.first)}` : ''}${c.last ? ` until ${day(c.last)}` : ''}`.trim() : 'Always') },
          { head: 'Status', cell: inUse },
          { head: 'Actions', right: true, cell: (c) => <Actions><Press about={c.name} onClick={() => setEdit(c)}>Edit</Press><Press bad about={c.name} onClick={() => ask({ title: `Delete ${c.name}?`, submit: 'Delete', danger: true, url: `${CODES}${c.id}/`, how: 'delete', done: 'Rate deleted', about: <p>This works only while nothing uses it.</p> })}>Delete</Press></Actions> },
        ]}
        empty="No rates yet."
      />
      {asked}
      {edit && (
        <FormModal<Record<string, unknown>>
          title={old ? `Edit ${old.name}` : 'Add rate'}
          submit="Save"
          onClose={() => setEdit(null)}
          values={old ? { ...old } : { kind: 'taxable', is_active: true }}
          fields={(v): Field[] => [
            { ...NAME, help: 'Such as GST 18%.' },
            { name: 'kind', label: 'Kind', type: 'select', required: true, options: KINDS },
            ...((v.kind ?? old?.kind ?? 'taxable') === 'taxable' ? [{ name: 'rate', label: 'Rate in %', type: 'number', min: 0.01, step: '0.01', required: true, help: 'The whole rate. CGST and SGST are half each.' } as Field] : []),
            { name: 'first', label: 'First day', type: 'date' },
            { name: 'last', label: 'Last day', type: 'date' },
            ...(old ? [ACTIVE] : []),
          ]}
          onSubmit={async (d) => {
            const body = nulls({ name: d.name, kind: d.kind, rate: d.kind === 'taxable' ? d.rate : '0', first: d.first ?? '', last: d.last ?? '', is_active: d.is_active ?? true }, 'first', 'last')
            await (old ? api.patch(`${CODES}${old.id}/`, body) : api.post(CODES, body))
            setEdit(null)
            await saved('Rate saved')
          }}
        />
      )}
    </section>
  )
}
