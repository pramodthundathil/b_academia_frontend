import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { DataList } from '../../components/DataList'
import { Icon } from '../../components/icons'
import type { Kpi } from '../../components/Kpis'
import { PageHead, Who } from '../../components/ui'
import { courseChoice } from '../../lib/choices'
import { date } from '../../lib/format'
import { useNew } from '../../lib/hooks'
import { useList } from '../../lib/query'
import { useCan } from '../../lib/session'
import type { Lead, LeadStage } from '../../lib/types'
import { AssignManyForm, CallForm, FollowUpForm, ImportForm, LeadForm, MoveManyForm } from './forms'
import { agentChoice, CALL_STATUSES, nameIn, SOURCES } from './options'
import { callColumn, followUpColumn, stageColumn } from './parts'

type Open = { form: 'call' | 'follow-up'; lead: Lead } | { form: 'assign' | 'move'; leads: Lead[]; done: () => void } | { form: 'import' } | null

export default function LeadsPage() {
  const can = useCan()
  const [adding, setAdding] = useNew()
  const [open, setOpen] = useState<Open>(null)
  const close = () => setOpen(null)
  const stages = useStages()
  const all = can('lead.view_all')
  const update = can('lead.update')
  const assign = can('lead.assign')
  const kpis: Kpi[] = [
    { show: '', label: 'All leads', icon: 'users' },
    { show: 'overdue', label: 'Follow-up overdue', icon: 'alert', tone: 'bad' },
    { show: 'today', label: 'Follow-up today', icon: 'clock', tone: 'warn' },
    { show: 'not_called', label: 'Not called yet', icon: 'phone', tone: 'warn' },
    ...(all ? [{ show: 'unassigned', label: 'With nobody', icon: 'user', tone: 'warn' } satisfies Kpi] : []),
  ]
  return (
    <>
      <PageHead title="Leads" note={all ? 'Everyone who may join your academy.' : 'The leads given to you.'}>
        {can('lead.create') && (
          <>
            <button type="button" className="btn-plain" onClick={() => setOpen({ form: 'import' })}>
              <Icon name="upload" /> Import CSV
            </button>
            <button type="button" className="btn-main" onClick={() => setAdding(true)}>
              <Icon name="plus" /> Add lead
            </button>
          </>
        )}
      </PageHead>
      <StageBar stages={stages} />
      <DataList<Lead>
        url="/leads/"
        search="Search name, phone or email"
        kpis={kpis}
        also={['stage']}
        fold
        pickers={[
          ...(all ? [{ name: 'assigned_to', label: 'Given to', source: '/lead-agents/', option: agentChoice }] : []),
          ...(can('course.view') ? [{ name: 'course', label: 'Course', source: '/courses/', option: courseChoice }] : []),
        ]}
        filters={[
          { name: 'call_status', label: 'Last call', options: CALL_STATUSES },
          { name: 'source', label: 'Source', options: SOURCES },
        ]}
        pick={
          update || assign
            ? {
                name: (l) => l.name,
                bar: (leads, done) => (
                  <>
                    {assign && (
                      <button type="button" className="btn-plain" onClick={() => setOpen({ form: 'assign', leads, done })}>
                        Give to someone
                      </button>
                    )}
                    {update && (
                      <button type="button" className="btn-plain" onClick={() => setOpen({ form: 'move', leads, done })}>
                        Move to stage
                      </button>
                    )}
                  </>
                ),
              }
            : undefined
        }
        columns={[
          {
            head: 'Lead',
            sort: 'name',
            cell: (l) => (
              <Who
                name={l.name}
                to={`/crm/leads/${l.id}`}
                note={
                  <>
                    {l.phone || l.email}
                    <span className="block">
                      {nameIn(SOURCES, l.source)}, {date(l.created_at)}
                    </span>
                  </>
                }
              />
            ),
          },
          stageColumn,
          followUpColumn,
          callColumn,
          { head: 'Given to', cell: (l) => l.assigned_to || <span className="text-warn">Nobody</span> },
          ...(update ? [{ head: 'Actions', right: true, cell: (l: Lead) => <Actions lead={l} onOpen={(form) => setOpen({ form, lead: l })} /> }] : []),
        ]}
        empty="No leads yet. Add one, import a CSV, or connect your website."
      />
      {adding && can('lead.create') && <LeadForm onClose={() => setAdding(false)} />}
      {open?.form === 'import' && <ImportForm onClose={close} />}
      {open?.form === 'call' && <CallForm lead={open.lead} onClose={close} />}
      {open?.form === 'follow-up' && <FollowUpForm lead={open.lead} onClose={close} />}
      {open?.form === 'assign' && <AssignManyForm leads={open.leads} onClose={close} onDone={() => (open.done(), close())} />}
      {open?.form === 'move' && <MoveManyForm leads={open.leads} stages={stages ?? []} onClose={close} onDone={() => (open.done(), close())} />}
    </>
  )
}

function Actions({ lead: l, onOpen }: { lead: Lead; onOpen: (form: 'call' | 'follow-up') => void }) {
  return (
    <span className="inline-flex items-center gap-1">
      {l.phone && (
        <a href={`tel:${l.phone.replace(/[^\d+]/g, '')}`} aria-label={`Call ${l.name}`} title="Call" className="btn-icon">
          <Icon name="phone" />
        </a>
      )}
      {l.stage_kind === 'open' && (
        <button type="button" aria-label={`Plan follow-up with ${l.name}`} title="Plan follow-up" className="btn-icon" onClick={() => onOpen('follow-up')}>
          <Icon name="calendar" />
        </button>
      )}
      <button type="button" className="btn-plain px-3 whitespace-nowrap" onClick={() => onOpen('call')}>
        Log call
      </button>
    </span>
  )
}

/** The stages, with how many leads of this list are in each. */
function useStages(): LeadStage[] | undefined {
  const [params] = useSearchParams()
  const query = new URLSearchParams()
  for (const name of ['search', 'show', 'assigned_to', 'course', 'call_status', 'source']) {
    const value = params.get(name)
    if (value) query.set(name, value)
  }
  return useList<LeadStage[]>(`/leads/stages/${query.size ? `?${query}` : ''}`).data
}

/** Press a stage to see only its leads. */
function StageBar({ stages }: { stages: LeadStage[] | undefined }) {
  const [params, setParams] = useSearchParams()
  const now = params.get('stage') ?? ''
  if (!stages) return <div className="shade mb-5 h-11" />
  const go = (stage: string) =>
    setParams((old) => {
      const next = new URLSearchParams(old)
      next.delete('page')
      if (stage) next.set('stage', stage)
      else next.delete('stage')
      return next
    })
  const total = stages.reduce((n, s) => n + s.leads, 0)
  return (
    <div role="group" aria-label="Stage" className="pills mb-5">
      {[{ id: '', name: 'All stages', leads: total }, ...stages].map((s) => (
        <button key={s.id} type="button" aria-current={now === s.id ? 'true' : undefined} className="pill flex-1 justify-center" onClick={() => go(s.id)}>
          {s.name} <span className="rounded-full bg-canvas px-2 text-xs tabular-nums">{s.leads}</span>
        </button>
      ))}
    </div>
  )
}
