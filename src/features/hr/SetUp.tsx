import type { ReactNode } from 'react'
import { useState } from 'react'
import type { Column } from '../../components/DataList'
import { DataList } from '../../components/DataList'
import type { Field } from '../../components/Form'
import { FormModal } from '../../components/Form'
import type { Kpi } from '../../components/Kpis'
import { saved } from '../../components/toast'
import { Badge } from '../../components/ui'
import { api } from '../../lib/api'
import { nulls } from './options'
import { Actions, AddButton, Press } from './parts'

export const ACTIVE: Field = { name: 'is_active', label: 'In use', type: 'checkbox' }
export const NAME: Field = { name: 'name', label: 'Name', required: true }
export const inUse = (r: { is_active: boolean }) => <Badge value={r.is_active ? 'active' : 'ended'}>{r.is_active ? 'In use' : 'Not in use'}</Badge>

type Row = { id: string; name: string }
export type Values = Record<string, unknown>

/** A short list that the academy names itself. */
export function SetUp<T extends Row>({ url, one, start, fields, columns, empty, note, also, nullable = ['most'], title = (r) => r.name, kpis, search }: { url: string; one: string; start: Values; fields: Field[] | ((v: Values, old: T | null) => Field[]); columns: Column<T>[]; empty: string; note?: ReactNode; /** Filters that belong to the page, such as its tab. */ also?: string[]; /** Boxes that may be nothing. Everything else empty is empty text. */ nullable?: string[]; title?: (row: T) => string; kpis?: Kpi[]; search?: string }) {
  const [edit, setEdit] = useState<T | 'new' | null>(null)
  const [remove, setRemove] = useState<T | null>(null)
  const old = edit === 'new' ? null : edit
  const values = old ? Object.fromEntries(Object.entries(old).map(([k, v]) => [k, v ?? ''])) : start
  return (
    <>
      {note && <p className="mb-4 text-ink-2">{note}</p>}
      <DataList<T>
        url={url}
        also={also}
        kpis={kpis}
        search={search}
        action={<AddButton onClick={() => setEdit('new')}>Add {one}</AddButton>}
        columns={[
          { head: 'Name', cell: (r) => <span className="font-medium">{title(r)}</span> },
          ...columns,
          { head: 'Actions', right: true, cell: (r) => <Actions><Press about={title(r)} onClick={() => setEdit(r)}>Edit</Press><Press bad about={title(r)} onClick={() => setRemove(r)}>Delete</Press></Actions> },
        ]}
        empty={empty}
      />
      {edit && (
        <FormModal<Values>
          title={old ? `Edit ${title(old)}` : `Add ${one}`}
          submit="Save"
          onClose={() => setEdit(null)}
          values={values}
          fields={typeof fields === 'function' ? (v) => fields(v, old) : fields}
          onSubmit={async (data) => {
            const body = nulls(data, ...nullable)
            await (old ? api.patch(`${url}${old.id}/`, body) : api.post(url, body))
            setEdit(null)
            await saved('Saved')
          }}
        />
      )}
      {remove && (
        <FormModal
          title={`Delete ${title(remove)}?`}
          submit="Delete"
          danger
          fields={[]}
          onClose={() => setRemove(null)}
          onSubmit={async () => {
            await api.delete(`${url}${remove.id}/`)
            setRemove(null)
            await saved('Deleted')
          }}
        >
          <p>This works only while nothing uses it. Otherwise take it out of use.</p>
        </FormModal>
      )}
    </>
  )
}
