import { useState } from 'react'
import { useNavigate } from 'react-router'
import type { Field } from '../../components/Form'
import { FormModal } from '../../components/Form'
import { saved } from '../../components/toast'
import { api } from '../../lib/api'
import { money } from '../../lib/format'
import { useApi } from '../../lib/query'
import { useMe } from '../../lib/session'
import type { Course, Member, Option, Page, StudentPlan, Subject } from '../../lib/types'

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

const PAYMENT_MODES: Option[] = [
  { value: 'razorpay', label: 'Student pays online (Razorpay)' },
  { value: 'manual', label: 'Paid manually at academy' },
  { value: 'without_payment', label: 'Grant access without payment' },
]

type Values = {
  student?: string
  course: string
  subject?: string
  plan: string
  payment_mode?: 'razorpay' | 'manual' | 'without_payment' | ''
  method?: string
  reference?: string
  reason?: string
}

export function EnrollForm({ student, onClose }: { student?: Option; onClose: () => void }) {
  const navigate = useNavigate()
  const me = useMe()
  const [course, setCourse] = useState('')
  const { data } = useApi<Page<StudentPlan>>(course ? `/student-plans/?course=${course}&active=True&page_size=100` : null)
  const { data: curriculum } = useApi<Subject[]>(course ? `/courses/${course}/curriculum/` : null)
  const plans = data?.results ?? []
  const subjects = curriculum ?? []
  const defaultMode = me.academy.razorpay_configured ? 'razorpay' : ''

  return (
    <FormModal<Values>
      title={student ? `Enrol ${student.label}` : 'Enrol a student'}
      submit="Enrol"
      values={{ payment_mode: defaultMode, subject: '' } as Values}
      onClose={onClose}
      onValues={(v) => setCourse(v.course ?? '')}
      fields={(v) => {
        const availablePlans = v.subject ? plans.filter((p) => !p.subject || p.subject === v.subject) : plans
        const plan = plans.find((p) => p.id === v.plan)
        const fields: Field[] = []
        if (!student) {
          fields.push({
            name: 'student',
            label: 'Student',
            type: 'picker',
            required: true,
            source: '/students/',
            option: (m: Member) => ({ value: m.id, label: `${m.full_name} (${m.email})` }),
          })
        }
        fields.push({
          name: 'course',
          label: 'Course',
          type: 'picker',
          required: true,
          source: '/courses/?status=published',
          option: (c: Course) => ({ value: c.id, label: c.title }),
        })
        if (course) {
          if (subjects.length > 0 && !plan?.subject) {
            fields.push({
              name: 'subject',
              label: 'Subject',
              type: 'select',
              options: subjects.map((s) => ({ value: s.id, label: s.title })),
              help: 'Leave blank for full course, or pick a specific subject.',
            })
          }
          fields.push({
            name: 'plan',
            label: 'Fee plan',
            type: 'select',
            required: true,
            options: availablePlans.map((p) => ({
              value: p.id,
              label: `${p.name}${p.subject_title ? ` (${p.subject_title})` : ''} – ${Number(p.price) ? money(p.price) : 'Free'}`,
            })),
          })
        }
        if (plan && Number(plan.price) > 0) {
          fields.push({
            name: 'payment_mode',
            label: 'Payment option',
            type: 'select',
            required: true,
            options: PAYMENT_MODES,
            help:
              v.payment_mode === 'razorpay'
                ? me.academy.razorpay_configured
                  ? 'Access stays locked until the student pays via Razorpay.'
                  : 'Set up your Razorpay keys in Academy settings first.'
                : v.payment_mode === 'without_payment'
                  ? 'Access is granted immediately without payment.'
                  : undefined,
          })
          if (v.payment_mode === 'manual') {
            fields.push(...paymentFields, { name: 'reason', label: 'Note' })
          } else if (v.payment_mode === 'without_payment') {
            fields.push({ name: 'reason', label: 'Reason', help: 'Optional note, e.g. Scholarship or fee waived.' })
          }
        }
        return fields
      }}
      onSubmit={async (data) => {
        const body: Record<string, unknown> = {
          student: student?.value ?? data.student,
          course: data.course,
          plan: data.plan,
        }
        if (data.subject) body.subject = data.subject
        if (data.payment_mode) body.payment_mode = data.payment_mode
        if (data.payment_mode === 'manual') {
          body.method = data.method
          body.reference = data.reference
        }
        if (data.reason) body.reason = data.reason
        const { id } = await api.post<{ id: string }>('/enrollments/', body)
        onClose()
        navigate(`/enrollments/${id}`)
        await saved(data.payment_mode === 'razorpay' ? 'Enrolment created — waiting for payment' : 'Student enrolled')
      }}
    />
  )
}
