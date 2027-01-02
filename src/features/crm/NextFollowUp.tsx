import { Tile } from '../../components/ui'
import { act } from '../../components/toast'
import { api } from '../../lib/api'
import { date, due, dueOn, when } from '../../lib/format'
import { useCan } from '../../lib/session'
import type { Lead, LeadOverview } from '../../lib/types'
import { inDays } from './options'

const SOON = [
  { days: 1, label: 'Tomorrow' },
  { days: 3, label: 'In 3 days' },
  { days: 7, label: 'In a week' },
]

/** What to do next with this lead, and the buttons to do it. */
export function NextFollowUp({ lead, next, onOpen }: { lead: Lead; next: LeadOverview['next'] | undefined; onOpen: (form: 'call' | 'done' | 'follow-up') => void }) {
  const update = useCan()('lead.update')
  const at = lead.next_follow_up_at
  const plan = (body: object, done: string) => void act(() => api.post(`/leads/${lead.id}/follow-up/`, body), done)
  if (!at) {
    const closed = lead.stage_kind !== 'open'
    return (
      <section aria-label="Next follow-up" className="card flex flex-wrap items-center gap-4">
        <Tile icon={closed ? 'check' : 'calendar'} />
        <div className="min-w-48 flex-1">
          <h2 className="text-base">{closed ? 'Nothing to follow up' : 'No follow-up planned'}</h2>
          <p className="text-ink-2">{closed ? `This lead is closed: ${lead.stage}.` : 'Choose when to contact them next.'}</p>
        </div>
        {update && !closed && (
          <div className="flex flex-wrap gap-2">
            {SOON.map((s) => (
              <button key={s.days} type="button" className="btn-plain" onClick={() => plan({ on: inDays(s.days) }, 'Follow-up planned')}>
                {s.label}
              </button>
            ))}
            <button type="button" className="btn-soft sm:min-h-10" onClick={() => onOpen('follow-up')}>
              Plan follow-up
            </button>
          </div>
        )}
      </section>
    )
  }
  const { text, late } = lead.follow_up_has_time ? due(at) : dueOn(at)
  return (
    <section aria-label="Next follow-up" className={`card ${late ? 'border-bad/40 bg-bad-bg/40' : ''}`}>
      <div className="flex flex-wrap items-center gap-4">
        <Tile icon={late ? 'alert' : 'clock'} className={`size-11 ${late ? 'bg-bad-bg text-bad' : 'bg-lilac text-link'}`} />
        <div className="min-w-48 flex-1">
          <p className="text-xs text-ink-2">Next follow-up</p>
          <h2 className={`text-lg ${late ? 'text-bad' : ''}`}>{text}</h2>
          <p className="text-ink-2">
            {lead.follow_up_has_time ? when(at) : `${date(at)}, any time`} · {lead.assigned_to ? `For ${lead.assigned_to}` : 'Given to nobody'}
            {next?.planned_by && ` · Planned by ${next.planned_by}`}
          </p>
        </div>
        {update && (
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-soft sm:min-h-10" onClick={() => onOpen('done')}>
              Mark done
            </button>
            <button type="button" className="btn-plain" onClick={() => onOpen('follow-up')}>
              Change
            </button>
            <button type="button" className="btn text-ink-2 hover:text-bad" onClick={() => plan({ at: null }, 'Follow-up cleared')}>
              Clear
            </button>
          </div>
        )}
      </div>
      {next?.note && <p className="mt-4 rounded-xl bg-canvas px-4 py-3 whitespace-pre-line">{next.note}</p>}
    </section>
  )
}
