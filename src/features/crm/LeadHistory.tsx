import type { ReactNode } from 'react'
import { DataList } from '../../components/DataList'
import type { IconName } from '../../components/icons'
import { Badge, Tile } from '../../components/ui'
import { date, due, dueOn, when } from '../../lib/format'
import type { LeadActivity, LeadFollowUp, LeadHistory as Entry } from '../../lib/types'
import { CALL_STATUSES, DIRECTIONS, HAPPENED, nameIn } from './options'

/** Every follow-up of a lead: when it was due, who did it and how it went. */
export function FollowUpList({ id }: { id: string }) {
  return <DataList<LeadFollowUp> url={`/leads/${id}/follow-ups/`} line={(f) => <FollowUpLine followUp={f} />} empty="No follow-ups yet. Those you plan show here, with who did them and when." />
}

export function LeadHistory({ id }: { id: string }) {
  return (
    <DataList<Entry>
      url={`/leads/${id}/activity/`}
      filters={[
        {
          name: 'kind',
          label: 'Show',
          options: [
            { value: 'call', label: 'Calls' },
            { value: 'note', label: 'Notes' },
            { value: 'follow_up', label: 'Follow-ups' },
            { value: 'stage', label: 'Stages' },
            { value: 'assigned', label: 'Given to' },
          ],
        },
      ]}
      line={(a) => <EntryLine entry={a} />}
      empty="Nothing yet."
    />
  )
}

const moment = (f: { due_at: string; has_time: boolean }) => (f.has_time ? when(f.due_at) : date(f.due_at))
const days = (n: number) => `${n} day${n === 1 ? '' : 's'} late`

type Look = { icon: IconName; tone: string; badge: string; words: string }

function lookOf(f: LeadFollowUp): Look {
  if (f.status === 'planned') {
    const { late } = f.has_time ? due(f.due_at) : dueOn(f.due_at)
    return late ? { icon: 'alert', tone: 'bg-bad-bg text-bad', badge: 'overdue', words: 'Overdue' } : { icon: 'clock', tone: 'bg-lilac text-link', badge: 'scheduled', words: 'Planned' }
  }
  if (f.status === 'done')
    return f.days_late ? { icon: 'check', tone: 'bg-warn-bg text-warn', badge: 'pending', words: `Done, ${days(f.days_late)}` } : { icon: 'check', tone: 'bg-ok-bg text-ok', badge: 'completed', words: 'Done on time' }
  return { icon: 'calendar', tone: 'bg-neutral-bg text-neutral', badge: 'ended', words: f.status === 'moved' ? 'Moved' : 'Cancelled' }
}

const ENDED = { planned: '', done: 'Done by', moved: 'Moved by', cancelled: 'Cancelled by' }

function FollowUpLine({ followUp: f }: { followUp: LeadFollowUp }) {
  const look = lookOf(f)
  const e = f.ended
  return (
    <Line icon={look.icon} tone={look.tone} title={`Due ${moment(f)}`} badge={<Badge value={look.badge}>{look.words}</Badge>}>
      {e && (
        <p>
          {ENDED[f.status]} <span className="font-medium">{e.by || 'Automatic'}</span>
          <span className="text-ink-2"> · {when(e.created_at)}</span>
        </p>
      )}
      {f.status === 'done' && e && (e.kind === 'call' ? <Call call={e} /> : e.text !== 'Done' && <Words>{e.text}</Words>)}
      {f.note && (
        <Words>
          <span className="text-ink-2">Plan: </span>
          {f.note}
        </Words>
      )}
      {f.planned_by && (
        <p className="text-xs text-ink-2">
          Planned by {f.planned_by}, {when(f.planned_at)}
        </p>
      )}
    </Line>
  )
}

const ICONS: Record<LeadActivity['kind'], IconName> = {
  created: 'plus',
  enquiry: 'inbox',
  call: 'phone',
  note: 'pencil',
  stage: 'layers',
  assigned: 'user',
  follow_up: 'calendar',
  converted: 'award',
}

function titleOf({ kind, planned, ended }: Entry): string {
  if (kind !== 'follow_up') return HAPPENED[kind]
  if (ended?.status === 'done') return 'Follow-up done'
  if (ended?.status === 'cancelled') return 'Follow-up cleared'
  if (ended?.status === 'moved') return 'Follow-up moved'
  return planned ? 'Follow-up planned' : 'Follow-up'
}

function EntryLine({ entry: a }: { entry: Entry }) {
  // What the server writes when nothing was typed. The title says the same.
  const said = a.kind === 'follow_up' && (a.planned || a.ended) && ['Planned', 'Cleared', 'Done'].includes(a.text)
  return (
    <Line icon={ICONS[a.kind]} title={titleOf(a)}>
      {a.kind === 'call' ? <Call call={a} /> : a.text && !said && <Words>{a.text}</Words>}
      {a.ended?.status === 'done' && (
        <p className="text-xs text-ink-2">
          Was due {moment(a.ended)}
          {a.ended.days_late > 0 && <span className="text-warn">, {days(a.ended.days_late)}</span>}
        </p>
      )}
      {a.planned && <p className="text-xs text-ink-2">Next follow-up: {moment(a.planned)}</p>}
      <p className="text-xs text-ink-2">
        {a.by || 'Automatic'} · {when(a.created_at)}
      </p>
    </Line>
  )
}

function Line({ icon, tone = 'bg-lilac text-link', title, badge, children }: { icon: IconName; tone?: string; title: string; badge?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex gap-4 px-5 py-4">
      <Tile icon={icon} className={`size-10 ${tone}`} />
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <p className="font-medium">{title}</p>
          {badge}
        </div>
        {children}
      </div>
    </div>
  )
}

const Words = ({ children }: { children: ReactNode }) => <p className="break-words whitespace-pre-line">{children}</p>

function Call({ call: c }: { call: LeadActivity }) {
  return (
    <>
      <p className="flex flex-wrap items-center gap-2">
        {c.call_status && <Badge value={c.call_status}>{nameIn(CALL_STATUSES, c.call_status)}</Badge>}
        <span className="text-xs text-ink-2">
          {nameIn(DIRECTIONS, c.direction)}
          {c.duration_minutes !== null && `, ${c.duration_minutes} min`}
        </span>
      </p>
      {c.text && <Words>{c.text}</Words>}
    </>
  )
}
