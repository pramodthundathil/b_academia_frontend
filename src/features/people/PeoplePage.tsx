import { useState } from 'react'
import { DataList } from '../../components/DataList'
import type { Field } from '../../components/Form'
import { FormModal } from '../../components/Form'
import { Icon } from '../../components/icons'
import { saved } from '../../components/toast'
import { Badge, PageHead, Who } from '../../components/ui'
import { api } from '../../lib/api'
import { date } from '../../lib/format'
import { useNew } from '../../lib/hooks'
import { useApi } from '../../lib/query'
import { useCan } from '../../lib/session'
import type { Member, Page, Role } from '../../lib/types'

export type Kind = 'student' | 'trainer' | 'staff'
export const pathOf = (kind: Kind) => (kind === 'staff' ? '/staff' : `/${kind}s`)
const TITLES = { student: 'Students', trainer: 'Trainers', staff: 'Staff' }
const NOTES = { student: 'Everyone learning at your academy.', trainer: 'The people who teach your courses.', staff: 'The people who run your academy.' }
const PERSON = { student: 'student', trainer: 'trainer', staff: 'staff member' }

/** Roles that can be given to staff. */
export function useStaffRoles() {
  const can = useCan()
  const { data } = useApi<Page<Role>>(can('role.view') ? '/roles/?page_size=100' : null)
  return data?.results
    .filter((r) => !['student', 'trainer'].includes(r.base_type))
    .map((r) => ({ value: r.id, label: r.name }))
}

function PeoplePage({ kind }: { kind: Kind }) {
  const can = useCan()
  const [adding, setAdding] = useNew()
  const [importing, setImporting] = useState(false)
  const path = pathOf(kind)
  return (
    <>
      <PageHead title={TITLES[kind]} note={NOTES[kind]}>
        {kind === 'student' && can('student.import') && (
          <button type="button" className="btn-plain" onClick={() => setImporting(true)}>
            <Icon name="upload" /> Import CSV
          </button>
        )}
        {can(`${kind}.create`) && (
          <button type="button" className="btn-main" onClick={() => setAdding(true)}>
            <Icon name="plus" /> Add {PERSON[kind]}
          </button>
        )}
      </PageHead>
      <DataList<Member>
        url={`${path}/`}
        search="Search name, email or phone"
        filters={[
          {
            name: 'status',
            label: 'Status',
            options: [
              { value: 'active', label: 'Active' },
              { value: 'invited', label: 'Invited' },
              { value: 'suspended', label: 'Suspended' },
            ],
          },
        ]}
        columns={[
          {
            head: 'Name',
            sort: 'name',
            cell: (m) => <Who name={m.full_name} to={`${path}/${m.id}`} note={m.email} />,
          },
          { head: 'Phone', cell: (m) => m.phone ?? '–' },
          ...(kind === 'staff' ? [{ head: 'Role', cell: (m: Member) => m.role }] : []),
          { head: 'Status', cell: (m) => <Badge value={m.status} /> },
          { head: 'Added', sort: 'added', cell: (m) => date(m.created_at) },
        ]}
        empty={`No ${TITLES[kind].toLowerCase()} yet.`}
      />
      {adding && can(`${kind}.create`) && <AddPerson kind={kind} onClose={() => setAdding(false)} />}
      {importing && <ImportStudents onClose={() => setImporting(false)} />}
    </>
  )
}

function AddPerson({ kind, onClose }: { kind: Kind; onClose: () => void }) {
  const roles = useStaffRoles()
  const fields: Field[] = [
    { name: 'full_name', label: 'Full name', required: true },
    { name: 'email', label: 'Email', type: 'email', required: true },
    { name: 'phone', label: 'Phone', type: 'tel', help: 'With country code, for example +919876543210.' },
  ]
  if (kind === 'staff' && roles) fields.push({ name: 'role', label: 'Role', type: 'select', required: true, options: roles })
  return (
    <FormModal
      title={`Add ${PERSON[kind]}`}
      submit="Send invite"
      onClose={onClose}
      fields={fields}
      onSubmit={async (data) => {
        await api.post(`${pathOf(kind)}/`, data)
        onClose()
        await saved(`Invite sent to ${data.email}`)
      }}
    />
  )
}

function ImportStudents({ onClose }: { onClose: () => void }) {
  return (
    <FormModal<{ file: FileList }>
      title="Import students"
      submit="Import and invite"
      onClose={onClose}
      fields={[{ name: 'file', label: 'CSV file', type: 'file', required: true }]}
      onSubmit={async ({ file }) => {
        const body = new FormData()
        body.append('file', file[0])
        const { created } = await api.post<{ created: number }>('/students/import/', body)
        onClose()
        await saved(`${created} students invited`)
      }}
    >
      <p>
        The first row must be <code className="rounded bg-canvas px-1">full_name,email,phone</code>. Up to 500 students. Each one is
        emailed an invite. If any row has a mistake, nothing is imported.
      </p>
    </FormModal>
  )
}

export const student = () => <PeoplePage key="student" kind="student" />
export const trainer = () => <PeoplePage key="trainer" kind="trainer" />
export const staff = () => <PeoplePage key="staff" kind="staff" />
