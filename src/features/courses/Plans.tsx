import { useState } from 'react'
import { DataList } from '../../components/DataList'
import type { Field } from '../../components/Form'
import { FormModal } from '../../components/Form'
import { saved } from '../../components/toast'
import { Badge } from '../../components/ui'
import { api } from '../../lib/api'
import { money } from '../../lib/format'
import { useApi } from '../../lib/query'
import { useCan } from '../../lib/session'
import type { StudentPlan, Subject } from '../../lib/types'

const TYPES = [
  { value: 'one_time', label: 'One time' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'quarterly', label: 'Quarterly' },
  { value: 'yearly', label: 'Yearly' },
  { value: 'free', label: 'Free' },
]
const REPEATS = ['monthly', 'quarterly', 'yearly']

export function Plans({ courseId }: { courseId: string }) {
  const canEdit = useCan()('plan.manage')
  const [edit, setEdit] = useState<StudentPlan | 'new' | null>(null)
  const { data: subjects } = useApi<Subject[]>(`/courses/${courseId}/curriculum/`)
  const plan = edit === 'new' ? null : edit
  const subjectOptions = (subjects ?? []).map((s) => ({ value: s.id, label: s.title }))
  return (
    <>
      {canEdit && (
        <button type="button" className="btn-plain mb-3" onClick={() => setEdit('new')}>
          Add fee plan
        </button>
      )}
      <DataList<StudentPlan>
        url="/student-plans/"
        fixed={{ course: courseId }}
        columns={[
          { head: 'Plan', cell: (p) => <span className="font-medium">{p.name}</span> },
          { head: 'Scope', cell: (p) => p.subject_title || 'Full course' },
          { head: 'Type', cell: (p) => p.type_label },
          { head: 'Price', cell: (p) => (Number(p.price) ? money(p.price) : 'Free') },
          { head: 'Status', cell: (p) => <Badge value={p.is_active ? 'active' : 'off'} /> },
          ...(canEdit
            ? [
                {
                  head: 'Actions',
                  right: true,
                  cell: (p: StudentPlan) => (
                    <button type="button" className="link" onClick={() => setEdit(p)}>
                      Edit
                    </button>
                  ),
                },
              ]
            : []),
        ]}
        empty="No fee plans yet. Add one so students can be enrolled."
      />
      {edit && (
        <FormModal<Record<string, unknown>>
          title={plan ? 'Edit fee plan' : 'Add fee plan'}
          submit="Save plan"
          onClose={() => setEdit(null)}
          values={plan ? { ...plan, subject: plan.subject ?? '' } : { type: 'monthly', subject: '', grace_days: 3, is_active: true }}
          fields={(v) => {
            const type = (v.type ?? plan?.type ?? 'monthly') as string
            const fields: Field[] = [
              { name: 'name', label: 'Name', required: true },
              ...(subjectOptions.length > 0
                ? [{ name: 'subject', label: 'Subject', type: 'select' as const, options: subjectOptions, help: 'Leave blank to apply to the whole course.' }]
                : []),
              { name: 'type', label: 'How it is paid', type: 'select', required: true, options: TYPES },
            ]
            if (type !== 'free') fields.push({ name: 'price', label: 'Price', type: 'number', required: true, min: 0.01, step: '0.01' })
            if (REPEATS.includes(type)) fields.push({ name: 'grace_days', label: 'Extra days after a missed payment', type: 'number', required: true, min: 0 })
            fields.push({ name: 'is_active', label: 'Open for new students', type: 'checkbox' })
            return fields
          }}
          onSubmit={async (data) => {
            const body = { ...data, subject: data.subject || null }
            await (plan ? api.patch(`/student-plans/${plan.id}/`, body) : api.post('/student-plans/', { ...body, course: courseId }))
            setEdit(null)
            await saved('Fee plan saved')
          }}
        />
      )}
    </>
  )
}
