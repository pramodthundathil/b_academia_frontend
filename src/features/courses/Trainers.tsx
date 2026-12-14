import { useState } from 'react'
import { FormModal } from '../../components/Form'
import { act, saved } from '../../components/toast'
import { Empty, Who } from '../../components/ui'
import { api } from '../../lib/api'
import { useCan } from '../../lib/session'
import type { CourseDetail, Member } from '../../lib/types'

export function Trainers({ course }: { course: CourseDetail }) {
  const can = useCan()
  const canEdit = can('course.assign_trainer') && can('trainer.view')
  const [open, setOpen] = useState(false)
  const ids = course.trainers.map((t) => t.id)
  const save = (trainers: string[]) => api.put(`/courses/${course.id}/trainers/`, { trainers })
  return (
    <>
      {canEdit && (
        <button type="button" className="btn-plain mb-3" onClick={() => setOpen(true)}>
          Add trainer
        </button>
      )}
      <div className="card p-0">
        {ids.length === 0 && <Empty>No trainers on this course yet.</Empty>}
        <ul className="divide-y divide-line">
          {course.trainers.map((t) => (
            <li key={t.id} className="flex items-center justify-between gap-3 px-5 py-3">
              <Who name={t.full_name} note={t.email} />
              {canEdit && (
                <button type="button" className="font-medium text-bad hover:underline" onClick={() => act(() => save(ids.filter((id) => id !== t.id)), 'Trainer removed')}>
                  Remove
                </button>
              )}
            </li>
          ))}
        </ul>
      </div>
      {open && (
        <FormModal<{ trainer: string }>
          title="Add trainer"
          submit="Add"
          onClose={() => setOpen(false)}
          fields={[{ name: 'trainer', label: 'Trainer', type: 'picker', required: true, source: '/trainers/', option: (m: Member) => ({ value: m.id, label: `${m.full_name} (${m.email})` }) }]}
          onSubmit={async ({ trainer }) => {
            await save([...new Set([...ids, trainer])])
            setOpen(false)
            await saved('Trainer added')
          }}
        />
      )}
    </>
  )
}
