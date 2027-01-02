import { useState } from 'react'
import { DataList } from '../../components/DataList'
import { FormModal, type Field } from '../../components/Form'
import { saved } from '../../components/toast'
import { Badge, Modal, PageHead } from '../../components/ui'
import { api } from '../../lib/api'
import { money } from '../../lib/format'
import { useNew } from '../../lib/hooks'
import { useApi } from '../../lib/query'
import type { Page } from '../../lib/types'
import { day, employeeChoice, employeeField, nulls, todayBox } from './options'
import { Actions, AddButton, Person, Press, useAsk } from './parts'
import type { Asset, AssetMove } from './types'

const KINDS = Object.entries({ computer: 'Computer', phone: 'Phone', id_card: 'ID card', key: 'Key', book: 'Book or teaching material', equipment: 'Equipment', other: 'Other' }).map(([value, label]) => ({ value, label }))
const STATUS = { free: { word: 'Free', tone: 'active' }, lent: { word: 'With someone', tone: 'scheduled' }, damaged: { word: 'Damaged', tone: 'pending' }, gone: { word: 'Lost or thrown away', tone: 'ended' } }
const DAY: Field = { name: 'day', label: 'Day', type: 'date', required: true }

export default function AssetsPage() {
  const [adding, setAdding] = useNew()
  const [edit, setEdit] = useState<Asset | null>(null)
  const [history, setHistory] = useState<Asset | null>(null)
  const [ask, asked] = useAsk()
  const close = () => (edit ? setEdit(null) : setAdding(false))
  return (
    <>
      <PageHead title="Assets" note="Laptops, ID cards, keys, books and who has them.">
        <AddButton onClick={() => setAdding(true)}>Add asset</AddButton>
      </PageHead>
      <DataList<Asset>
        url="/hr/assets/"
        search="Search name, number or person"
        kpis={[
          { show: 'lent', label: 'With someone', icon: 'users' },
          { show: 'free', label: 'Free', icon: 'check', tone: 'ok' },
          { show: 'damaged', label: 'Damaged', icon: 'alert', tone: 'warn' },
          { show: 'gone', label: 'Lost or thrown away', icon: 'close' },
        ]}
        filters={[{ name: 'kind', label: 'Kind', options: KINDS, isMenu: true }]}
        pickers={[{ name: 'holder', label: 'With', source: '/hr/employees/', option: employeeChoice }]}
        columns={[
          { head: 'Asset', sort: 'name', cell: (a) => <><p className="font-medium">{a.name}</p><p className="text-xs text-ink-2">{[a.kind_label, a.tag].filter(Boolean).join(' · ')}</p></> },
          { head: 'With', cell: (a) => (a.holder_id ? <Person name={a.holder} id={a.holder_id} /> : '–') },
          { head: 'Value', right: true, cell: (a) => (a.value ? money(a.value) : '–') },
          { head: 'Status', cell: (a) => <Badge value={STATUS[a.status].tone}>{STATUS[a.status].word}</Badge> },
          {
            head: 'Actions',
            right: true,
            cell: (a) => {
              const url = `/hr/assets/${a.id}`
              const back = (title: string, status?: string) =>
                ask({
                  title, submit: 'Save', url: `${url}/take-back/`, done: 'Saved', values: { day: todayBox(), status: status ?? 'free' },
                  fields: [...(status ? [] : [{ name: 'status', label: 'How is it', type: 'select' as const, required: true, options: [{ value: 'free', label: 'Fine, free again' }, { value: 'damaged', label: 'Damaged' }, { value: 'gone', label: 'Lost or thrown away' }] }]), DAY, { name: 'note', label: 'Note', help: 'Needed when it is damaged or lost.' }],
                  about: <p>{a.name} {a.tag}{a.holder && `, from ${a.holder}`}.</p>, body: (d) => ({ status, ...d }),
                })
              return (
                <Actions>
                  {a.status === 'free' && <Press about={a.name} onClick={() => ask({ title: `Give ${a.name}`, submit: 'Give', url: `${url}/lend/`, done: 'Given', values: { day: todayBox() }, fields: [employeeField, DAY, { name: 'note', label: 'Note' }] })}>Give</Press>}
                  {a.status === 'lent' && <Press about={a.name} onClick={() => back('Take it back')}>Take back</Press>}
                  {(a.status === 'damaged' || a.status === 'gone') && <Press about={a.name} onClick={() => back('In use again', 'free')}>In use again</Press>}
                  {a.status === 'free' && <Press about={a.name} onClick={() => back('Damaged or lost')}>Report</Press>}
                  <Press about={a.name} onClick={() => setHistory(a)}>History</Press>
                  <Press about={a.name} onClick={() => setEdit(a)}>Edit</Press>
                </Actions>
              )
            },
          },
        ]}
        empty="No assets yet."
      />
      {asked}
      {(adding || edit) && (
        <FormModal<Record<string, unknown>>
          title={edit ? 'Edit asset' : 'Add asset'}
          submit="Save"
          onClose={close}
          values={edit ? { ...edit, value: edit.value ?? '' } : {}}
          fields={[{ name: 'name', label: 'Name', required: true }, { name: 'kind', label: 'Kind', type: 'select', required: true, options: KINDS }, { name: 'tag', label: 'Serial or tag number' }, { name: 'value', label: 'Value', type: 'number', min: 0, step: '0.01' }, { name: 'note', label: 'Note' }]}
          onSubmit={async (data) => {
            const body = nulls(data, 'value')
            await (edit ? api.patch(`/hr/assets/${edit.id}/`, body) : api.post('/hr/assets/', body))
            close()
            await saved('Asset saved')
          }}
        />
      )}
      {history && <Moves asset={history} onClose={() => setHistory(null)} />}
    </>
  )
}

function Moves({ asset, onClose }: { asset: Asset; onClose: () => void }) {
  const { data } = useApi<Page<AssetMove>>(`/hr/assets/${asset.id}/moves/?page_size=100`)
  return (
    <Modal title={`${asset.name} ${asset.tag}`} onClose={onClose}>
      {data && !data.count && <p className="text-ink-2">Nothing has happened to it yet.</p>}
      <ul className="divide-y divide-line">
        {data?.results.map((m) => (
          <li key={m.id} className="py-3">
            <p className="font-medium">{m.what}{m.employee && `: ${m.employee}`}</p>
            <p className="text-ink-2">{[day(m.day), m.note, m.by && `saved by ${m.by}`].filter(Boolean).join(', ')}</p>
          </li>
        ))}
      </ul>
    </Modal>
  )
}

export const MyAssets = () => (
  <>
    <PageHead title="Things I have" note="What the academy gave you to use. Give it back to HR when you leave." />
    <DataList<Asset> url="/my-hr/assets/" columns={[{ head: 'What', cell: (a) => <span className="font-medium">{a.name}</span> }, { head: 'Kind', cell: (a) => a.kind_label }, { head: 'Number', cell: (a) => a.tag || '–' }]} empty="You have nothing from the academy." />
  </>
)
