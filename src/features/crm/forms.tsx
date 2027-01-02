import { useNavigate } from 'react-router'
import type { Field } from '../../components/Form'
import { FormModal } from '../../components/Form'
import { saved } from '../../components/toast'
import { api } from '../../lib/api'
import { courseChoice } from '../../lib/choices'
import { useCan } from '../../lib/session'
import type { Lead, LeadStage } from '../../lib/types'
import type { Plan } from './options'
import { agentChoice, CALL_STATUSES, DIRECTIONS, momentOf, SOURCES, startPlan } from './options'

type Close = { onClose: () => void }

/** Add a lead, or change one. */
export function LeadForm({ lead, onClose }: Close & { lead?: Lead }) {
  const can = useCan()
  const navigate = useNavigate()
  const fields: Field[] = [
    { name: 'name', label: 'Name', required: true },
    { name: 'phone', label: 'Phone', type: 'tel' },
    { name: 'email', label: 'Email', type: 'email', help: 'A phone number or an email is needed.' },
    { name: 'source', label: 'Where they came from', type: 'select', required: true, options: SOURCES },
  ]
  if (can('course.view')) fields.push({ name: 'course', label: 'Interested in', type: 'picker', source: '/courses/', option: courseChoice, shown: lead?.course || undefined })
  if (!lead && can('lead.assign')) fields.push({ name: 'assigned_to', label: 'Give to', type: 'picker', source: '/lead-agents/', option: agentChoice, none: 'Nobody yet' })
  if (!lead) fields.push({ name: 'note', label: 'Note', type: 'textarea' })
  return (
    <FormModal
      title={lead ? 'Edit lead' : 'Add lead'}
      submit={lead ? 'Save' : 'Add lead'}
      onClose={onClose}
      values={lead && { name: lead.name, phone: lead.phone, email: lead.email, source: lead.source, course: lead.course_id ?? '' }}
      fields={fields}
      onSubmit={async (data) => {
        if (lead) await api.patch(`/leads/${lead.id}/`, data)
        else {
          const { id } = await api.post<{ id: string }>('/leads/', data)
          navigate(`/crm/leads/${id}`)
        }
        onClose()
        await saved(lead ? 'Saved' : 'Lead added')
      }}
    />
  )
}

type Call = { status: string; direction: string; duration_minutes?: string; note?: string } & Plan

export function CallForm({ lead, onClose }: Close & { lead: Lead }) {
  const open = lead.stage_kind === 'open'
  return (
    <FormModal<Call>
      title={`Call with ${lead.name}`}
      submit="Save call"
      onClose={onClose}
      values={{ direction: 'outgoing' }}
      fields={(v) => [
        { name: 'status', label: 'Call status', type: 'select', required: true, options: CALL_STATUSES },
        { name: 'direction', label: 'Who called', type: 'select', required: true, options: DIRECTIONS },
        ...(v.status === 'connected' ? [{ name: 'duration_minutes', label: 'Minutes', type: 'number', min: 0 } satisfies Field] : []),
        { name: 'note', label: 'What was said', type: 'textarea' },
        ...(open ? [{ name: 'day', label: 'Next follow-up', type: 'date', required: v.status === 'call_back', help: 'This call settles the follow-up planned before.' } satisfies Field] : []),
        ...(open && v.day ? [{ name: 'time', label: 'Time', type: 'time' } satisfies Field] : []),
      ]}
      onSubmit={async ({ day, time, duration_minutes, ...data }) => {
        const { at, on } = momentOf({ day, time })
        await api.post(`/leads/${lead.id}/call/`, { ...data, duration_minutes: duration_minutes ? Number(duration_minutes) : null, next_follow_up_at: at, next_follow_up_on: on })
        onClose()
        await saved('Call saved')
      }}
    />
  )
}

export function FollowUpForm({ lead, onClose }: Close & { lead: Lead }) {
  return (
    <FormModal<Plan & { note?: string }>
      title="Plan a follow-up"
      submit="Save"
      onClose={onClose}
      values={startPlan(lead.next_follow_up_at, lead.follow_up_has_time)}
      fields={[
        { name: 'day', label: 'Date', type: 'date', required: true },
        { name: 'time', label: 'Time', type: 'time', help: 'Leave it empty if any time that day is fine.' },
        { name: 'note', label: 'Note', type: 'textarea' },
      ]}
      onSubmit={async ({ note, ...plan }) => {
        await api.post(`/leads/${lead.id}/follow-up/`, { ...momentOf(plan), note })
        onClose()
        await saved('Follow-up planned')
      }}
    />
  )
}

/** For a follow-up that was not a phone call. */
export function DoneForm({ lead, onClose }: Close & { lead: Lead }) {
  return (
    <FormModal<Plan & { note?: string }>
      title="Mark follow-up done"
      submit="Mark done"
      onClose={onClose}
      fields={(v) => [
        { name: 'note', label: 'What happened', type: 'textarea', help: 'For example: sent the fees on WhatsApp, or they visited.' },
        { name: 'day', label: 'Next follow-up', type: 'date' },
        ...(v.day ? [{ name: 'time', label: 'Time', type: 'time' } satisfies Field] : []),
      ]}
      onSubmit={async ({ note, ...plan }) => {
        const { at, on } = momentOf(plan)
        await api.post(`/leads/${lead.id}/follow-up/done/`, { note, next_follow_up_at: at, next_follow_up_on: on })
        onClose()
        await saved('Follow-up done')
      }}
    >
      <p>Spoke on the phone? Use Log call instead. It marks the follow-up done too.</p>
    </FormModal>
  )
}

export function NoteForm({ lead, onClose }: Close & { lead: Lead }) {
  return (
    <FormModal
      title="Add a note"
      submit="Save note"
      onClose={onClose}
      fields={[{ name: 'note', label: 'Note', type: 'textarea', required: true }]}
      onSubmit={async (data) => {
        await api.post(`/leads/${lead.id}/note/`, data)
        onClose()
        await saved('Note saved')
      }}
    />
  )
}

export function AssignForm({ lead, onClose }: Close & { lead: Lead }) {
  return (
    <FormModal<{ to: string }>
      title={`Give ${lead.name} to`}
      submit="Save"
      onClose={onClose}
      values={{ to: lead.assigned_to_id ?? '' }}
      fields={[{ name: 'to', label: 'Person', type: 'picker', source: '/lead-agents/', option: agentChoice, shown: lead.assigned_to || undefined, none: 'Nobody' }]}
      onSubmit={async ({ to }) => {
        await api.post(`/leads/${lead.id}/assign/`, { to: to || null })
        onClose()
        await saved('Saved')
      }}
    />
  )
}

export function LostForm({ lead, stage, onClose }: Close & { lead: Lead; stage: string }) {
  return (
    <FormModal
      title="Why was this lead lost?"
      submit="Save"
      onClose={onClose}
      fields={[{ name: 'reason', label: 'Reason', required: true, help: 'For example: fees, timing, or joined elsewhere.' }]}
      onSubmit={async (data) => {
        await api.post(`/leads/${lead.id}/move/`, { ...data, stage })
        onClose()
        await saved('Saved')
      }}
    />
  )
}

type Many = Close & { leads: Lead[]; onDone: () => void }
const many = (n: number) => `${n} lead${n === 1 ? '' : 's'}`

/** Give the chosen leads to one person. */
export function AssignManyForm({ leads, onClose, onDone }: Many) {
  return (
    <FormModal<{ to: string }>
      title={`Give ${many(leads.length)} to`}
      submit="Save"
      onClose={onClose}
      values={{ to: '' }}
      fields={[{ name: 'to', label: 'Person', type: 'picker', source: '/lead-agents/', option: agentChoice, none: 'Nobody' }]}
      onSubmit={async ({ to }) => {
        const { changed } = await api.post<{ changed: number }>('/leads/assign-many/', { leads: leads.map((l) => l.id), to: to || null })
        onDone()
        await saved(`${many(changed)} changed`)
      }}
    />
  )
}

/** Move the chosen leads to one stage. */
export function MoveManyForm({ leads, stages, onClose, onDone }: Many & { stages: LeadStage[] }) {
  return (
    <FormModal<{ stage: string; reason?: string }>
      title={`Move ${many(leads.length)}`}
      submit="Move"
      onClose={onClose}
      fields={(v) => [
        { name: 'stage', label: 'Stage', type: 'select', required: true, options: stages.map((s) => ({ value: s.id, label: s.name })) },
        ...(stages.find((s) => s.id === v.stage)?.kind === 'lost' ? [{ name: 'reason', label: 'Why were they lost', required: true, help: 'Saved for each of them.' } satisfies Field] : []),
      ]}
      onSubmit={async (data) => {
        const { changed } = await api.post<{ changed: number }>('/leads/move-many/', { ...data, leads: leads.map((l) => l.id) })
        onDone()
        await saved(`${many(changed)} moved`)
      }}
    />
  )
}

export function ImportForm({ onClose }: Close) {
  return (
    <FormModal<{ file: FileList }>
      title="Import leads"
      submit="Import"
      onClose={onClose}
      fields={[{ name: 'file', label: 'CSV file', type: 'file', required: true }]}
      onSubmit={async ({ file }) => {
        const body = new FormData()
        body.append('file', file[0])
        const { created, skipped } = await api.post<{ created: number; skipped: number }>('/leads/import/', body)
        onClose()
        await saved(`${created} added${skipped ? `, ${skipped} skipped because they are open leads already` : ''}`)
      }}
    >
      <p>
        The first row must be <code className="rounded bg-canvas px-1">name,phone,email,source</code>. Up to 1,000 leads, each with a phone number or an
        email. If any row has a mistake, nothing is imported.
      </p>
    </FormModal>
  )
}
