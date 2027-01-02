import type { Field } from '../../components/Form'
import type { Choice } from '../../lib/choices'
import { namedChoice } from '../../lib/choices'
import type { Option } from '../../lib/types'
import type { Employee, LeaveRequest, Private } from './types'

const list = (words: Record<string, string>): Option[] => Object.entries(words).map(([value, label]) => ({ value, label }))

// The same words as hr/models.py.
export const TYPES = list({ permanent: 'Permanent', probation: 'On probation', fixed_term: 'Fixed term', part_time: 'Part time', visiting: 'Visiting', intern: 'Intern' })
export const GENDERS = list({ female: 'Female', male: 'Male', other: 'Other' })
export const EXITS = list({ resigned: 'Resigned', contract_ended: 'Contract ended', retired: 'Retired', dismissed: 'Dismissed', death: 'Death', disabled: 'Disablement', other: 'Other' })
export const METHODS = list({ bank: 'Bank transfer', upi: 'UPI', cheque: 'Cheque', cash: 'Cash' })
export const DOCUMENTS = list({
  aadhaar: 'Aadhaar', pan: 'PAN card', photo: 'Photo', resume: 'Resume', education: 'Education certificate', experience: 'Experience letter', offer: 'Offer letter', contract: 'Contract', bank: 'Bank proof',
  pf: 'PF or ESI form', police: 'Police clearance', certification: 'Professional certification', medical: 'Medical', resignation: 'Resignation or relieving letter', other: 'Other',
})
export const PAPERS = '.pdf,.png,.jpg,.jpeg,.webp,.doc,.docx'
export const WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

export const employeeChoice = (e: Employee): Choice => ({ value: e.id, label: e.name, note: [e.code, e.job_title].filter(Boolean).join(' · ') })
export const employeeField: Field = { name: 'employee', label: 'Employee', type: 'picker', required: true, source: '/hr/employees/?show=working', option: employeeChoice }
export const departmentField: Field = { name: 'department', label: 'Department', type: 'picker', source: '/hr/departments/', option: namedChoice }

/** Empty boxes are sent as nothing, not as empty text. */
export const filled = <T extends object>(data: T): T => Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v === '' ? null : v])) as T

const two = (n: number) => String(n).padStart(2, '0')
/** Today, where this device is, as a date box needs it. */
export const todayBox = (now = new Date()) => `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`
/** The month a payroll is most likely wanted for: this one from the 20th on, and before that the last. */
export const likelyMonth = (now = new Date()) => todayBox(new Date(now.getFullYear(), now.getMonth() - (now.getDate() < 20 ? 1 : 0), 1)).slice(0, 7)

/** A day from the server. It has no time, so no time zone may move it. */
export const day = (value: string | null): string => (value ? new Date(`${value}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '–')
export const monthName = (value: string): string => new Date(`${value.slice(0, 7)}-01T00:00:00Z`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' })

export function span(r: Pick<LeaveRequest, 'first' | 'last' | 'half_day'>): string {
  if (r.half_day) return `${day(r.first)}, half day`
  return r.first === r.last ? day(r.first) : `${day(r.first)} to ${day(r.last)}`
}
export const daysText = (n: number): string => `${n} ${n === 1 ? 'day' : 'days'}`

export const payFields: Field[] = [
  { name: 'paid_on', label: 'Paid on', type: 'date', required: true },
  { name: 'method', label: 'How', type: 'select', required: true, options: METHODS },
  { name: 'reference', label: 'Reference', help: 'Such as the bank’s UTR number.' },
]

/** The months a payroll can be started for, newest first. Payroll begins with October 2026. */
export function recentMonths(now = new Date()): Option[] {
  const months: Option[] = []
  for (let back = 0; back < 12; back++) {
    const value = todayBox(new Date(now.getFullYear(), now.getMonth() - back, 1)).slice(0, 7)
    if (value >= '2026-10') months.push({ value, label: monthName(value) })
  }
  return months
}

export const workFields: Field[] = [
  { name: 'job_title', label: 'Job title' },
  departmentField,
  { name: 'type', label: 'Employment', type: 'select', required: true, options: TYPES },
  { name: 'joined_on', label: 'Joined on', type: 'date', required: true },
  { name: 'probation_ends_on', label: 'Probation ends on', type: 'date' },
  { name: 'contract_ends_on', label: 'Contract ends on', type: 'date' },
  { name: 'manager', label: 'Reports to', type: 'picker', source: '/hr/employees/?show=working', option: employeeChoice },
  { name: 'shift', label: 'Working hours', type: 'picker', source: '/hr/shifts/?active=1', option: namedChoice },
]
export const roleField: Field = { name: 'role', label: 'Role', type: 'picker', source: '/roles/?for=work', option: namedChoice }

const yes = (value: boolean) => (value ? 'Yes' : 'No')
export const privateItems = (p: Private): [string, string][] => [
  ['Date of birth', day(p.date_of_birth)],
  ['Gender', GENDERS.find((g) => g.value === p.gender)?.label ?? ''],
  ['Address', p.address],
  ['In an emergency', [p.emergency_name, p.emergency_phone].filter(Boolean).join(', ')],
  ['PAN', p.pan],
  ['Aadhaar', p.aadhaar_last4 && `Ends in ${p.aadhaar_last4}`],
  ['Bank', p.bank_name],
  ['Account number', p.bank_account],
  ['IFSC', p.bank_ifsc],
  ['Provident fund', yes(p.pf_member)],
  ['UAN', p.uan],
  ['Pension scheme', yes(p.pf_member && p.eps_member)],
  ['ESI', yes(p.esi_member)],
  ['ESI number', p.esi_number],
]

/** Only these may be nothing. Everything else that is empty is empty text. */
export const nulls = <T extends object>(data: T, ...names: string[]): T => Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v === '' && names.includes(k) ? null : v])) as T

/** For sending files together with words. */
export function toForm(data: Record<string, unknown>): FormData {
  const body = new FormData()
  for (const [key, value] of Object.entries(data)) {
    if (value instanceof FileList) for (const file of value) body.append(key, file)
    else if (value !== '' && value !== null && value !== undefined) body.append(key, String(value))
  }
  return body
}

/** A time of the day, where this device is. */
export const at = (value: string | null): string => (value ? new Date(value).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : '–')
/** "09:00:00" as "9:00 am". */
export const hour = (value: string): string => new Date(`2026-01-01T${value.slice(0, 5)}`).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })
/** Minutes as "1 h 20 min". */
export const minutes = (n: number): string => (n < 60 ? `${n} min` : `${Math.floor(n / 60)} h ${n % 60} min`)

/** The same words as RequestKind in hr/models.py, and what each asks for. */
export const REQUESTS = list({ loan: 'Advance or loan', overtime: 'Overtime', attendance: 'Attendance correction', profile: 'Change of my details', resignation: 'Resignation', other: 'Other request' })
export const ATTENDANCE = list({ present: 'Present', half_day: 'Half day', absent: 'Absent' })
export const DETAILS: Record<string, string> = {
  date_of_birth: 'Date of birth', gender: 'Gender', address: 'Address', emergency_name: 'Person to call in an emergency', emergency_phone: 'Their phone', pan: 'PAN', aadhaar_last4: 'Aadhaar, last 4 digits',
  bank_name: 'Bank', bank_account: 'Account number', bank_ifsc: 'IFSC', uan: 'UAN', esi_number: 'ESI number',
}
