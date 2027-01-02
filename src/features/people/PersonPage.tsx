import { useState } from 'react'
import { useParams } from 'react-router'
import { Avatar } from '../../components/Brand'
import { FormModal } from '../../components/Form'
import { act, saved } from '../../components/toast'
import { Badge, Crumb, Details, Loaded, PageHead } from '../../components/ui'
import { api } from '../../lib/api'
import { date } from '../../lib/format'
import { useApi } from '../../lib/query'
import { useCan } from '../../lib/session'
import type { Member } from '../../lib/types'
import { EnrollForm } from '../enrollments/EnrollForm'
import type { Kind } from './PeoplePage'
import { pathOf } from './PeoplePage'
import { StudentReport } from './StudentReport'
import { TrainerReport } from './TrainerReport'

function PersonPage({ kind }: { kind: Kind }) {
  const { id } = useParams()
  const base = `${pathOf(kind)}/${id}/`
  const query = useApi<Member>(base)
  const can = useCan()
  const [open, setOpen] = useState<'edit' | 'suspend' | 'enroll' | null>(null)
  const close = () => setOpen(null)
  return (
    <Loaded query={query}>
      {(m) => (
        <>
          <Crumb to={pathOf(kind)}>{{ student: 'Students', trainer: 'Trainers' }[kind]}</Crumb>
          <PageHead
            title={
              <span className="flex flex-wrap items-center gap-4">
                <Avatar name={m.full_name} className="size-14 text-lg" />
                <span className="min-w-0 break-words">{m.full_name}</span>
                <Badge value={m.status} />
              </span>
            }
          >
            {m.status === 'invited' && can(`${kind}.create`) && (
              <button type="button" className="btn-plain" onClick={() => act(() => api.post(`${base}resend-invite/`), 'Invite sent again')}>
                Resend invite
              </button>
            )}
            {can(`${kind}.suspend`) && m.status === 'active' && (
              <button type="button" className="btn-plain" onClick={() => setOpen('suspend')}>
                Suspend
              </button>
            )}
            {can(`${kind}.suspend`) && m.status === 'suspended' && (
              <button type="button" className="btn-plain" onClick={() => act(() => api.post(`${base}activate/`), `${m.full_name} can sign in again`)}>
                Activate
              </button>
            )}
            {can(`${kind}.update`) && (
              <button type="button" className="btn-plain" onClick={() => setOpen('edit')}>
                Edit
              </button>
            )}
            {kind === 'student' && can('enrollment.create') && can('course.view') && m.status !== 'suspended' && (
              <button type="button" className="btn-main" onClick={() => setOpen('enroll')}>
                Enrol in a course
              </button>
            )}
          </PageHead>
          {kind === 'student' ? <StudentReport id={m.id} about={<About member={m} />} /> : <TrainerReport id={m.id} about={<About member={m} />} />}
          {open === 'edit' && (
            <FormModal
              title="Edit details"
              submit="Save"
              onClose={close}
              values={{ full_name: m.full_name, phone: m.phone ?? '' }}
              fields={[
                { name: 'full_name', label: 'Full name', required: true },
                { name: 'phone', label: 'Phone', type: 'tel' },
              ]}
              onSubmit={async (data) => {
                await api.patch(base, data)
                close()
                await saved('Saved')
              }}
            />
          )}
          {open === 'suspend' && (
            <FormModal
              title={`Suspend ${m.full_name}?`}
              submit="Suspend"
              danger
              onClose={close}
              fields={[]}
              onSubmit={async () => {
                await api.post(`${base}suspend/`)
                close()
                await saved(`${m.full_name} is suspended`)
              }}
            >
              <p>They are signed out at once and cannot sign in again until you activate them.</p>
            </FormModal>
          )}
          {open === 'enroll' && <EnrollForm student={{ value: m.id, label: m.full_name }} onClose={close} />}
        </>
      )}
    </Loaded>
  )
}

function About({ member: m }: { member: Member }) {
  return (
    <div className="card mb-6">
      <Details
        items={[
          ['Email', m.email],
          ['Phone', m.phone],
          ['Role', m.role],
          ['Joined', date(m.joined_at)],
          ['Added', date(m.created_at)],
        ]}
      />
    </div>
  )
}

export const student = () => <PersonPage kind="student" />
export const trainer = () => <PersonPage kind="trainer" />
