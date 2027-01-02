import type { Choice } from '../../lib/choices'
import type { LeadActivity, LeadAgent, Option } from '../../lib/types'

// The same words as crm/models.py.
export const SOURCES: Option[] = [
  { value: 'walk_in', label: 'Walk-in' },
  { value: 'phone', label: 'Phone call' },
  { value: 'website', label: 'Website' },
  { value: 'facebook', label: 'Facebook' },
  { value: 'instagram', label: 'Instagram' },
  { value: 'google', label: 'Google' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'referral', label: 'Referral' },
  { value: 'event', label: 'Event' },
  { value: 'other', label: 'Other' },
]

export const CALL_STATUSES: Option[] = [
  { value: 'connected', label: 'Connected' },
  { value: 'no_answer', label: 'No answer' },
  { value: 'busy', label: 'Busy' },
  { value: 'switched_off', label: 'Switched off' },
  { value: 'call_back', label: 'Asked to call back' },
  { value: 'wrong_number', label: 'Wrong number' },
]

export const DIRECTIONS: Option[] = [
  { value: 'outgoing', label: 'We called them' },
  { value: 'incoming', label: 'They called us' },
]

export const HAPPENED: Record<LeadActivity['kind'], string> = {
  created: 'Added',
  enquiry: 'Enquired',
  call: 'Call',
  note: 'Note',
  stage: 'Stage changed',
  assigned: 'Given to',
  follow_up: 'Follow-up',
  converted: 'Became a student',
}

export const nameIn = (options: Option[], value: string) => options.find((o) => o.value === value)?.label ?? value

export const agentChoice = (a: LeadAgent): Choice => ({ value: a.id, label: a.name, note: a.role })

/** WhatsApp needs the country code. Ten digits alone are taken as an Indian number. */
export function whatsappLink(phone: string): string {
  const digits = phone.replace(/\D/g, '').replace(/^0+/, '')
  return `https://wa.me/${digits.length === 10 ? `91${digits}` : digits}`
}

/** The day and time boxes of a follow-up. */
export type Plan = { day?: string; time?: string }

const two = (n: number) => String(n).padStart(2, '0')
const boxes = (d: Date): Required<Plan> => ({ day: `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`, time: `${two(d.getHours())}:${two(d.getMinutes())}` })

/** Starts at this moment, or at what is planned already if that is still to come. */
export function startPlan(at: string | null, hasTime: boolean, now = new Date()): Required<Plan> {
  if (!at || new Date(at) <= now) return boxes(now)
  const planned = boxes(new Date(at))
  return hasTime ? planned : { ...planned, time: '' }
}

/** The day so many days from now, for planning with one press. */
export const inDays = (days: number, now = new Date()): string => boxes(new Date(now.getFullYear(), now.getMonth(), now.getDate() + days)).day

/** What to send: a moment, or only a day when no time was chosen. */
export const momentOf = ({ day, time }: Plan): { at: string | null; on: string | null } =>
  day && time ? { at: new Date(`${day}T${time}`).toISOString(), on: null } : { at: null, on: day || null }
