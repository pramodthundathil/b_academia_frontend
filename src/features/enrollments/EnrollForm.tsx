import { useState } from 'react'
import { useNavigate } from 'react-router'
import type { Field } from '../../components/Form'
import { FormModal } from '../../components/Form'
import { saved } from '../../components/toast'
import { api } from '../../lib/api'
import { money } from '../../lib/format'
import { useApi } from '../../lib/query'
import type { Course, Member, Option, Page, StudentPlan } from '../../lib/types'

export const paymentFields: Field[] = [
  {
    name: 'method',
    label: 'Paid by',
    type: 'select',
    required: true,
    options: [
      { value: 'cash', label: 'Cash' },
      { value: 'upi', label: 'UPI' },
      { value: 'card', label: 'Card' },
      { value: 'bank', label: 'Bank transfer' },
    ],
  },
  { name: 'reference', label: 'Receipt or payment reference', required: true },
]

type Values = { student?: string; course: string; plan: string }

export function EnrollForm({ student, onClose }: { student?: Option; onClose: () => void }) {
  const navigate = useNavigate()
  const [course, setCourse] = useState('')
  const { data } = useApi<Page<StudentPlan>>(course ? `/student-plans/?course=${course}&active=True&page_size=100` : null)
  const plans = data?.results ?? []
  return (
    <FormModal<Values>
      title={student ? `Enrol ${student.label}` : 'Enrol a student'}
      submit="Enrol"
      onClose={onClose}
      onValues={(v) => setCourse(v.course ?? '')}
      fields={(v) => {
        const plan = plans.find((p) => p.id === v.plan)
        const fields: Field[] = []
        if (!student)
          fields.push({
            name: 'student',
            label: 'Student',
            type: 'picker',
            required: true,
            source: '/students/',
            option: (m: Member) => ({ value: m.id, label: `${m.full_name} (${m.email})` }),
          })
        fields.push({
          name: 'course',
          label: 'Course',
          type: 'picker',
          required: true,
          source: '/courses/?status=published',
          option: (c: Course) => ({ value: c.id, label: c.title }),
        })
        if (course)
          fields.push({
            name: 'plan',
            label: 'Fee plan',
            type: 'select',
            required: true,
            options: plans.map((p) => ({ value: p.id, label: `${p.name} – ${Number(p.price) ? money(p.price) : 'Free'}` })),
          })
        return plan && Number(plan.price) ? [...fields, ...paymentFields] : fields
      }}
      onSubmit={async (data) => {
        const { id } = await api.post<{ id: string }>('/enrollments/', { student: student?.value, ...data })
        onClose()
        navigate(`/enrollments/${id}`)
        await saved('Student enrolled')
      }}
    />
  )
}
