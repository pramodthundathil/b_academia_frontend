import type { ReactNode } from 'react'
import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { Avatar } from '../../components/Brand'
import { FormModal } from '../../components/Form'
import { Icon } from '../../components/icons'
import { act, saved } from '../../components/toast'
import { Badge, Crumb, Empty, Failed, Loaded, PageHead, Panel, Who } from '../../components/ui'
import { api } from '../../lib/api'
import { date, when } from '../../lib/format'
import type { Query } from '../../lib/query'
import { useApi } from '../../lib/query'
import { useCan } from '../../lib/session'
import type { Lead, LeadOverview, LeadStage, Page, WhatsApp } from '../../lib/types'
import { Tabs } from '../people/report'
import { AssignForm, CallForm, DoneForm, FollowUpForm, LeadForm, LostForm, NoteForm } from './forms'
import { FollowUpList, LeadHistory } from './LeadHistory'
import { NextFollowUp } from './NextFollowUp'
import { nameIn, SOURCES, whatsappLink } from './options'
import { WhatsAppChat } from './WhatsAppChat'

type Open = 'edit' | 'call' | 'done' | 'follow-up' | 'note' | 'assign' | 'convert' | 'delete' | null

const TABS = [
  { key: '', label: 'Follow-ups' },
  { key: 'history', label: 'All history' },
]
const CHAT = { key: 'whatsapp', label: 'WhatsApp' }

export default function LeadPage() {
  const { id } = useParams()
  const query = useApi<Lead>(`/leads/${id}/`)
  const overview = useApi<LeadOverview>(`/leads/${id}/overview/`)
  const can = useCan()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [open, setOpen] = useState<Open>(null)
  const close = () => setOpen(null)
  const update = can('lead.update')
  const connected = useApi<WhatsApp>('/crm/whatsapp/').data?.connected
  const tab = params.get('tab') ?? ''
  return (
    <Loaded query={query}>
      {(l) => (
        <>
          <Crumb to="/crm/leads">Leads</Crumb>
          <PageHead
            title={
              <span className="flex flex-wrap items-center gap-4">
                <Avatar name={l.name} className="size-14 text-lg" />
                <span className="min-w-0 break-words">{l.name}</span>
                <Badge value={l.stage_kind}>{l.stage}</Badge>
              </span>
            }
            note={[l.phone, l.email, l.course].filter(Boolean).join(' · ')}
          >
            {l.phone && (
              <>
                <a href={`tel:${l.phone.replace(/[^\d+]/g, '')}`} className="btn-plain">
                  <Icon name="phone" /> Call
                </a>
                {connected ? (
                  <Link to="?tab=whatsapp" className="btn-plain">
                    WhatsApp
                  </Link>
                ) : (
                  <a href={whatsappLink(l.phone)} target="_blank" rel="noreferrer" className="btn-plain">
                    WhatsApp
                  </a>
                )}
              </>
            )}
            {l.student_id
              ? can('student.view') && (
                  <Link to={`/students/${l.student_id}`} className="btn-plain">
                    Open student page
                  </Link>
                )
              : update &&
                can('student.create') && (
                  <button type="button" className="btn-plain" onClick={() => setOpen('convert')}>
                    Make a student
                  </button>
                )}
            {update && (
              <button type="button" className="btn-main" onClick={() => setOpen('call')}>
                Log call
              </button>
            )}
          </PageHead>

          <Stages lead={l} />

          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="min-w-0 space-y-6">
              <NextFollowUp lead={l} next={overview.data?.next} onOpen={setOpen} />
              <Numbers query={overview} />
              <div>
                <div className="flex flex-wrap items-start justify-between gap-x-4">
                  <Tabs name="Lead" tabs={connected || l.wa_last_at ? [...TABS, CHAT] : TABS} now={tab} />
                  {update && (
                    <button type="button" className="btn-plain mb-5" onClick={() => setOpen('note')}>
                      <Icon name="pencil" /> Add note
                    </button>
                  )}
                </div>
                {tab === 'whatsapp' ? <WhatsAppChat key={l.id} lead={l} /> : tab === 'history' ? <LeadHistory id={l.id} /> : <FollowUpList id={l.id} />}
              </div>
            </div>

            <aside className="min-w-0 space-y-6">
              <People query={overview} />
              <Panel
                title="Details"
                icon="user"
                action={
                  update && (
                    <button type="button" className="link" onClick={() => setOpen('edit')}>
                      Edit
                    </button>
                  )
                }
              >
                <dl className="space-y-3 p-5">
                  <Fact name="Given to">
                    {l.assigned_to || 'Nobody'}
                    {can('lead.assign') && (
                      <button type="button" aria-label="Give to someone" className="link ml-2" onClick={() => setOpen('assign')}>
                        Change
                      </button>
                    )}
                  </Fact>
                  <Fact name="Phone">{l.phone}</Fact>
                  <Fact name="Email">
                    {l.email && (
                      <a href={`mailto:${l.email}`} className="link">
                        {l.email}
                      </a>
                    )}
                  </Fact>
                  <Fact name="Interested in">{l.course}</Fact>
                  <Fact name="Came from">{nameIn(SOURCES, l.source)}</Fact>
                  <Fact name="Added">{date(l.created_at)}</Fact>
                  {l.lost_reason && <Fact name="Lost because">{l.lost_reason}</Fact>}
                </dl>
                {can('lead.delete') && (
                  <div className="border-t border-line px-5 py-3">
                    <button type="button" className="font-medium text-bad hover:underline" onClick={() => setOpen('delete')}>
                      Delete lead
                    </button>
                  </div>
                )}
              </Panel>
            </aside>
          </div>

          {open === 'edit' && <LeadForm lead={l} onClose={close} />}
          {open === 'call' && <CallForm lead={l} onClose={close} />}
          {open === 'done' && <DoneForm lead={l} onClose={close} />}
          {open === 'follow-up' && <FollowUpForm lead={l} onClose={close} />}
          {open === 'note' && <NoteForm lead={l} onClose={close} />}
          {open === 'assign' && <AssignForm lead={l} onClose={close} />}
          {open === 'convert' && (
            <FormModal
              title={`Make ${l.name} a student?`}
              submit="Make a student"
              fields={[]}
              onClose={close}
              onSubmit={async () => {
                await api.post(`/leads/${l.id}/convert/`)
                close()
                await saved(`${l.name} is now a student`)
              }}
            >
              <p>{l.email ? `An invite is sent to ${l.email}. You can then enrol them in a course from their student page.` : 'Add an email address to this lead first. The student signs in with it.'}</p>
            </FormModal>
          )}
          {open === 'delete' && (
            <FormModal
              title={`Delete ${l.name}?`}
              submit="Delete"
              danger
              fields={[]}
              onClose={close}
              onSubmit={async () => {
                await api.delete(`/leads/${l.id}/`)
                navigate('/crm/leads', { replace: true })
                await saved('Lead deleted')
              }}
            >
              <p>Their calls and history are deleted too. To keep them, move the lead to your lost stage instead.</p>
            </FormModal>
          )}
        </>
      )}
    </Loaded>
  )
}

function Fact({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-ink-2">{name}</dt>
      <dd className="font-medium break-words">{children || '–'}</dd>
    </div>
  )
}

/** Press a stage to move the lead there. Those already passed are filled. */
function Stages({ lead }: { lead: Lead }) {
  const update = useCan()('lead.update')
  const [lost, setLost] = useState('')
  const { data } = useApi<Page<LeadStage>>('/lead-stages/?page_size=100')
  if (!data) return <div className="shade mb-6 h-11" />
  const move = (s: LeadStage) => (s.kind === 'lost' ? setLost(s.id) : void act(() => api.post(`/leads/${lead.id}/move/`, { stage: s.id }), `Moved to ${s.name}`))
  const at = data.results.findIndex((s) => s.id === lead.stage_id)
  const look = (s: LeadStage, n: number) => {
    if (n === at) return s.kind === 'lost' ? 'bg-bad text-white' : s.kind === 'won' ? 'bg-ok text-white' : 'bg-brand text-on-brand'
    // A lost lead did not pass the stages before it.
    if (n < at && lead.stage_kind !== 'lost') return 'bg-lilac text-link enabled:hover:brightness-95'
    return 'text-ink-2 enabled:hover:bg-canvas enabled:hover:text-ink'
  }
  return (
    <>
      <div role="group" aria-label="Stage" className="pills mb-6">
        {data.results.map((s, n) => (
          <button key={s.id} type="button" disabled={!update || n === at} aria-current={n === at ? 'true' : undefined} className={`min-h-9 flex-1 rounded-lg px-3 font-medium whitespace-nowrap transition ${look(s, n)}`} onClick={() => move(s)}>
            {s.name}
          </button>
        ))}
      </div>
      {lost && <LostForm lead={lead} stage={lost} onClose={() => setLost('')} />}
    </>
  )
}

function Numbers({ query: { data: o } }: { query: Query<LeadOverview> }) {
  const items: [string, ReactNode, string][] = [
    ['Calls', o?.calls, o ? `${o.connected} connected` : ''],
    ['Follow-ups done', o?.follow_ups, o ? (o.late ? `${o.late} late` : o.follow_ups ? 'All on time' : 'None yet') : ''],
    ['Last contact', o && (o.last_at ? date(o.last_at) : 'Never'), o?.people[0] ? `By ${o.people[0].name}` : ''],
  ]
  return (
    <dl aria-label="Summary" className="card grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">
      {items.map(([name, value, note]) => (
        <div key={name} className="min-w-0">
          <dt className="text-xs text-ink-2">{name}</dt>
          <dd className="font-display text-xl font-semibold tabular-nums">{value ?? '–'}</dd>
          <dd className="min-h-[1.5em] text-xs break-words text-ink-2">{note}</dd>
        </div>
      ))}
    </dl>
  )
}

const many = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

/** Everyone who called or followed up, the latest first. */
function People({ query: { data, error, refetch } }: { query: Query<LeadOverview> }) {
  if (!data && error) return <Failed error={error} retry={refetch} />
  return (
    <Panel title="Who followed up" icon="users">
      {!data ? (
        <div className="p-5">
          <div className="shade h-10" />
        </div>
      ) : data.people.length === 0 ? (
        <Empty icon="phone">Nobody has contacted this lead yet.</Empty>
      ) : (
        <ul className="divide-y divide-line">
          {data.people.map((p) => (
            <li key={`${p.name} ${p.last_at}`} className="px-5 py-3.5">
              <Who
                name={p.name || 'Someone who left'}
                note={
                  <>
                    {many(p.calls, 'call')}, {many(p.follow_ups, 'follow-up')} done
                    {p.late > 0 && <span className="text-warn"> ({p.late} late)</span>}
                    <span className="block">Last: {when(p.last_at)}</span>
                  </>
                }
              />
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}
