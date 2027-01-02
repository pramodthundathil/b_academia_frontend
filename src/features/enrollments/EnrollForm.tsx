import { useState } from 'react'
import { useNavigate } from 'react-router'
import type { Field } from '../../components/Form'
import { FormModal } from '../../components/Form'
import { saved } from '../../components/toast'
import { api } from '../../lib/api'
import { courseChoice, subjectChoice } from '../../lib/choices'
import { money } from '../../lib/format'
import { useMe } from '../../lib/session'
import type { Member, Option, StudentPlan } from '../../lib/types'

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

const planChoice = (p: StudentPlan) => ({
  value: p.id,
  label: `${p.name}${p.subject_title ? ` (${p.subject_title})` : ''} – ${Number(p.price) ? money(p.price) : 'Free'}`,
})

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
  const [picked, setPicked] = useState<StudentPlan>()
  const defaultMode = me.academy.razorpay_configured ? 'razorpay' : ''

  return (
    <FormModal<Values>
      title={student ? `Enrol ${student.label}` : 'Enrol a student'}
      submit="Enrol"
      values={{ payment_mode: defaultMode, subject: '' } as Values}
      onClose={onClose}
      fields={(v) => {
        const plan = picked?.id === v.plan ? picked : undefined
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
          option: courseChoice,
          clears: ['subject', 'plan'],
        })
        if (v.course) {
          if (!plan?.subject) {
            fields.push({
              name: 'subject',
              label: 'Subject',
              type: 'picker',
              source: `/subjects/?course=${v.course}`,
              option: subjectChoice,
              none: 'Full course',
              help: 'Leave blank for full course, or pick a specific subject.',
            })
          }
          fields.push({
            name: 'plan',
            label: 'Fee plan',
            type: 'picker',
            required: true,
            source: `/student-plans/?course=${v.course}&active=True${v.subject ? `&covers=${v.subject}` : ''}`,
            option: planChoice,
            shown: plan && planChoice(plan).label,
            onPick: setPicked,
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
