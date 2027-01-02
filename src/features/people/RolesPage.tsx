import { useState } from 'react'
import { DataList } from '../../components/DataList'
import { FormModal } from '../../components/Form'
import { saved } from '../../components/toast'
import { Loading, Modal, PageHead } from '../../components/ui'
import { api } from '../../lib/api'
import { label } from '../../lib/format'
import { useApi } from '../../lib/query'
import { useCan, useMe } from '../../lib/session'
import type { Role } from '../../lib/types'

export default function RolesPage() {
  const can = useCan()
  const me = useMe()
  const [edit, setEdit] = useState<Role | 'new' | null>(null)
  const [remove, setRemove] = useState<Role | null>(null)
  const editable = (r: Role) => can('role.update') && !['academy_admin', 'student'].includes(r.base_type) && r.name !== me.role.name
  return (
    <>
      <PageHead title="Roles" note="A role decides what people can see and do.">
        {can('role.create') && (
          <button type="button" className="btn-main" onClick={() => setEdit('new')}>
            Add role
          </button>
        )}
      </PageHead>
      <DataList<Role>
        url="/roles/"
        columns={[
          { head: 'Role', cell: (r) => <span className="font-medium">{r.name}</span> },
          { head: 'Type', cell: (r) => (r.is_system ? 'Built in' : 'Your own') },
          { head: 'People', cell: (r) => r.people },
          { head: 'Permissions', cell: (r) => r.permissions.length },
          {
            head: 'Actions',
            right: true,
            cell: (r) => (
              <span className="inline-flex gap-4">
                {editable(r) && (
                  <button type="button" className="link" onClick={() => setEdit(r)}>
                    Edit
                  </button>
                )}
                {!r.is_system && can('role.delete') && (
                  <button type="button" className="font-medium text-bad hover:underline" onClick={() => setRemove(r)}>
                    Delete
                  </button>
                )}
              </span>
            ),
          },
        ]}
        empty="No roles."
      />
      {edit && <RoleEditor role={edit === 'new' ? null : edit} onClose={() => setEdit(null)} />}
      {remove && (
        <FormModal
          title={`Delete ${remove.name}?`}
          submit="Delete"
          danger
          fields={[]}
          onClose={() => setRemove(null)}
          onSubmit={async () => {
            await api.delete(`/roles/${remove.id}/`)
            setRemove(null)
            await saved('Role deleted')
          }}
        />
      )}
    </>
  )
}

function RoleEditor({ role, onClose }: { role: Role | null; onClose: () => void }) {
  const can = useCan()
  const { data: groups } = useApi<{ module: string; permissions: string[] }[]>('/permissions/')
  const [chosen, setChosen] = useState(() => new Set(role?.permissions))
  const toggle = (name: string) =>
    setChosen((old) => {
      const next = new Set(old)
      if (!next.delete(name)) next.add(name)
      return next
    })
  const title = role ? `Edit ${role.name}` : 'Add role'
  if (!groups) return <Modal title={title} onClose={onClose}><Loading /></Modal>
  return (
    <FormModal<{ name: string }>
      title={title}
      submit="Save role"
      onClose={onClose}
      values={{ name: role?.name ?? '' }}
      fields={role?.is_system ? [] : [{ name: 'name', label: 'Name', required: true }]}
      onSubmit={async ({ name }) => {
        const body = { name: name ?? role?.name, permissions: [...chosen] }
        await (role ? api.patch(`/roles/${role.id}/`, body) : api.post('/roles/', body))
        onClose()
        await saved('Role saved')
      }}
    >
      <div className="max-h-[45vh] space-y-4 overflow-y-auto rounded-lg border border-line p-4">
        {groups.map((g) => (
          <fieldset key={g.module}>
            <legend className="mb-1 font-medium">{['crm', 'hr'].includes(g.module) ? g.module.toUpperCase() : label(g.module)}</legend>
            <div className="grid gap-1 sm:grid-cols-2">
              {g.permissions.map((p) => (
                <label key={p} className={`flex items-center gap-2 ${can(p) ? '' : 'opacity-50'}`}>
                  <input type="checkbox" className="size-4 accent-violet" disabled={!can(p)} checked={chosen.has(p)} onChange={() => toggle(p)} />
                  {label(p.replace('.', ': ')).replace(/^(Crm|Hr)\b/, (w) => w.toUpperCase())}
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
    </FormModal>
  )
}
