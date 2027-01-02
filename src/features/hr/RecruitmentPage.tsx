import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { DataList, type Column } from '../../components/DataList'
import { FormModal, type Field } from '../../components/Form'
import { act, saved } from '../../components/toast'
import { Badge, Crumb, Details, Empty, Loaded, PageHead, Panel } from '../../components/ui'
import { api } from '../../lib/api'
import type { Choice } from '../../lib/choices'
import { when } from '../../lib/format'
import { useNew } from '../../lib/hooks'
import { useApi } from '../../lib/query'
import { useCan } from '../../lib/session'
import { Tabs } from '../people/report'
import { day, departmentField, employeeField, PAPERS, roleField, todayBox, toForm, TYPES } from './options'
import { Actions, AddButton, Files, Press, useAsk } from './parts'
import { NAME, SetUp } from './SetUp'
import type { Candidate, CandidateFull, Interview, Stage, Vacancy } from './types'

const STAGES: { value: Stage; label: string }[] = [
  { value: 'applied', label: 'Applied' },
  { value: 'shortlisted', label: 'Shortlisted' },
  { value: 'interview', label: 'Interview' },
  { value: 'selected', label: 'Selected' },
  { value: 'rejected', label: 'Rejected' },
]
const TONE: Record<Stage, string> = { applied: 'open', shortlisted: 'scheduled', interview: 'pending', selected: 'approved', rejected: 'declined', hired: 'active' }
const StageBadge = ({ of: c }: { of: Candidate }) => <Badge value={TONE[c.stage]}>{c.stage_label}</Badge>
const score = (n: number | null) => (n === null ? '–' : `${Number(n.toFixed(1))} of 5`)

const vacancyField: Field = { name: 'vacancy', label: 'Vacancy', type: 'picker', required: true, source: '/hr/vacancies/?show=open', option: (v: Vacancy): Choice => ({ value: v.id, label: v.title, note: v.department_name }) }
const candidateFields: Field[] = [
  vacancyField,
  { name: 'name', label: 'Full name', required: true },
  { name: 'email', label: 'Email', type: 'email' },
  { name: 'phone', label: 'Phone', type: 'tel' },
  { name: 'source', label: 'How they found you', help: 'For example: a newspaper, or a teacher’s friend.' },
  { name: 'note', label: 'Note', type: 'textarea' },
]

export default function RecruitmentPage() {
  const now = useSearchParams()[0].get('tab') ?? ''
  const [adding, setAdding] = useNew()
  const go = useNavigate()
  return (
    <>
      <PageHead title="Recruitment" note="From a vacancy to a new employee." />
      <Tabs name="Recruitment" tabs={[{ key: '', label: 'Candidates' }, { key: 'vacancies', label: 'Vacancies' }]} now={now} />
      {now === 'vacancies' ? (
        <SetUp<Vacancy & { name: string }>
          url="/hr/vacancies/" one="vacancy" also={['tab']} start={{ type: 'permanent', openings: 1, is_open: true }} nullable={['department', 'closes_on']} empty="No vacancies yet."
          title={(v) => v.title}
          columns={[
            { head: 'Department', cell: (v) => v.department_name || '–' },
            { head: 'Places', right: true, cell: (v) => `${v.hired} of ${v.openings} filled` },
            { head: 'Candidates', right: true, cell: (v) => <Link to={`/hr/recruitment?vacancy=${v.id}`} className="link">{v.people}</Link> },
            { head: 'Status', cell: (v) => <><Badge value={v.is_open ? 'active' : 'ended'}>{v.is_open ? 'Open' : 'Closed'}</Badge>{v.closes_on && <p className="mt-1 text-xs text-ink-2">until {day(v.closes_on)}</p>}</> },
          ]}
          fields={(_, old) => [
            { ...NAME, name: 'title', label: 'Job title' },
            { ...departmentField, shown: old?.department_name },
            { name: 'type', label: 'Employment', type: 'select', required: true, options: TYPES },
            { name: 'openings', label: 'How many people', type: 'number', min: 1, step: '1', required: true },
            { name: 'about', label: 'About the job', type: 'textarea' },
            { name: 'closes_on', label: 'Apply until', type: 'date' },
            { name: 'is_open', label: 'Open for candidates', type: 'checkbox' },
          ]}
        />
      ) : (
        <DataList<Candidate>
          url="/hr/candidates/"
          search="Search name, email or phone"
          kpis={[
            { show: 'applied', label: 'Applied', icon: 'inbox' },
            { show: 'shortlisted', label: 'Shortlisted', icon: 'check' },
            { show: 'interview', label: 'Interview', icon: 'chat', tone: 'warn' },
            { show: 'selected', label: 'Selected', icon: 'award', tone: 'ok' },
            { show: 'hired', label: 'Hired', icon: 'badge', tone: 'ok' },
          ]}
          pickers={[{ name: 'vacancy', label: 'Vacancy', source: '/hr/vacancies/', option: vacancyField.option as (row: never) => Choice }]}
          action={<AddButton onClick={() => setAdding(true)}>Add candidate</AddButton>}
          columns={[
            { head: 'Name', sort: 'name', cell: (c) => <><Link to={`/hr/recruitment/candidates/${c.id}`} className="link">{c.name}</Link><p className="text-xs text-ink-2">{c.email || c.phone}</p></> },
            { head: 'For', cell: (c) => c.vacancy },
            { head: 'Applied', sort: 'applied', cell: (c) => day(c.created_at.slice(0, 10)) },
            { head: 'Interviews', sort: 'score', right: true, cell: (c) => score(c.score) },
            { head: 'Stage', cell: (c) => <StageBadge of={c} /> },
          ]}
          empty="No candidates yet. Add a vacancy first."
        />
      )}
      {adding && (
        <FormModal
          title="Add candidate"
          submit="Add candidate"
          onClose={() => setAdding(false)}
          fields={[...candidateFields, { name: 'resume', label: 'Resume', type: 'file', accept: PAPERS, help: 'PDF, picture or Word, up to 25 MB.' }]}
          onSubmit={async (data) => {
            const made = await api.post<CandidateFull>('/hr/candidates/', toForm(data))
            await saved('Candidate added')
            void go(`/hr/recruitment/candidates/${made.id}`)
          }}
        />
      )}
    </>
  )
}

export function CandidatePage() {
  const { id } = useParams()
  const can = useCan()
  const go = useNavigate()
  const [ask, asked] = useAsk()
  const [open, setOpen] = useState<'edit' | 'hire' | 'file' | null>(null)
  const url = `/hr/candidates/${id}`
  const close = () => setOpen(null)
  return (
    <Loaded query={useApi<CandidateFull>(`${url}/`)}>
      {(c) => {
        const hired = c.stage === 'hired'
        return (
          <>
            <Crumb to="/hr/recruitment">Recruitment</Crumb>
            <PageHead title={<span className="flex flex-wrap items-center gap-4">{c.name} <StageBadge of={c} /></span>} note={`For ${c.vacancy}`}>
              {!hired && <button type="button" className="btn-plain" onClick={() => setOpen('edit')}>Edit</button>}
              {!hired && <button type="button" className="btn-plain" onClick={() => ask({ title: `Delete ${c.name}?`, submit: 'Delete', danger: true, url: `${url}/`, how: 'delete', done: 'Candidate deleted', then: () => go('/hr/recruitment'), about: <p>Their details, interviews and files are removed for good.</p> })}>Delete</button>}
              {c.stage === 'selected' && can('staff.create') && <button type="button" className="btn-main" onClick={() => setOpen('hire')}>Hire</button>}
              {c.employee_id && can('staff.view') && <Link to={`/hr/employees/${c.employee_id}`} className="btn-main">Open employee</Link>}
            </PageHead>
            {!hired && (
              <div role="group" aria-label="Stage" className="pills mb-6 w-fit">
                {STAGES.map((s) => (
                  <button key={s.value} type="button" aria-current={c.stage === s.value ? 'true' : undefined} className="pill" onClick={() => c.stage !== s.value && act(() => api.post(`${url}/move/`, { stage: s.value }), `Moved to ${s.label.toLowerCase()}`)}>
                    {s.label}
                  </button>
                ))}
              </div>
            )}
            <div className="space-y-6">
              <div className="card"><Details items={[['Email', c.email], ['Phone', c.phone], ['Found you through', c.source], ['Added', day(c.created_at.slice(0, 10))], ['Interviews', score(c.score)], ['Note', c.note]]} /></div>
              <Panel title="Interviews" icon="chat" action={!hired && c.stage !== 'rejected' && <button type="button" className="link" onClick={() => ask({ title: 'Plan an interview', submit: 'Plan interview', url: '/hr/interviews/', done: 'Interview planned', fields: [{ ...employeeField, name: 'interviewer', label: 'Interviewer' }, { name: 'at', label: 'When', type: 'datetime', required: true }, { name: 'place', label: 'Where', help: 'A room, or a link.' }], body: (d) => ({ ...d, candidate: c.id }), about: <p className="text-ink-2">The interviewer is told, and sees the resume.</p> })}>Plan an interview</button>}>
                {c.interviews.length ? (
                  <ul className="divide-y divide-line">
                    {c.interviews.map((i) => (
                      <li key={i.id} className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2 px-5 py-4">
                        <div className="min-w-0">
                          <p className="font-medium">{i.interviewer}, {when(i.at)}</p>
                          <p className="text-ink-2">{[i.place, i.feedback].filter(Boolean).join('. ')}</p>
                        </div>
                        {i.score ? <Badge value="approved">{i.score} of 5</Badge> : <Press bad about={i.interviewer} onClick={() => ask({ title: 'Cancel interview?', submit: 'Cancel interview', danger: true, url: `/hr/interviews/${i.id}/`, how: 'delete', done: 'Interview cancelled', about: <p>{i.interviewer}, {when(i.at)}. They are told.</p> })}>Cancel</Press>}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <Empty icon="chat">No interviews yet.</Empty>
                )}
              </Panel>
              <Panel title="Files" icon="folder" action={!hired && <button type="button" className="link" onClick={() => setOpen('file')}>Add file</button>}>
                <div className="space-y-2 p-5">
                  {c.files.length ? c.files.map((f) => (
                    <p key={f.id} className="flex justify-between gap-4">
                      <a href={f.link} target="_blank" rel="noreferrer" className="link break-all">{f.file_name}</a>
                      {!hired && <Press bad about={f.file_name} onClick={() => ask({ title: 'Delete file?', submit: 'Delete', danger: true, url: `${url}/files/${f.id}/`, how: 'delete', done: 'File deleted', about: <p>{f.file_name}</p> })}>Delete</Press>}
                    </p>
                  )) : <span className="text-ink-2">No files.</span>}
                </div>
              </Panel>
            </div>
            {asked}
            {open === 'edit' && (
              <FormModal<Record<string, unknown>> title="Edit candidate" submit="Save" onClose={close} values={{ ...c, vacancy: c.vacancy_id }} fields={candidateFields.map((f) => (f.name === 'vacancy' ? { ...f, shown: c.vacancy } : f))} onSubmit={async (data) => { await api.patch(`${url}/`, data); close(); await saved('Saved') }} />
            )}
            {open === 'file' && (
              <FormModal title="Add file" submit="Upload" onClose={close} fields={[{ name: 'file', label: 'File', type: 'file', accept: PAPERS, required: true }]} onSubmit={async (data) => { await api.post(`${url}/files/`, toForm(data)); close(); await saved('File added') }} />
            )}
            {open === 'hire' && (
              <FormModal<Record<string, string>>
                title={`Hire ${c.name}`}
                submit="Make them an employee"
                onClose={close}
                values={{ joined_on: todayBox() }}
                fields={[
                  { name: 'joined_on', label: 'Joins on', type: 'date', required: true },
                  { name: 'probation_ends_on', label: 'Probation ends on', type: 'date' },
                  ...(can('role.view') && c.email ? [{ ...roleField, label: 'Role, if they will sign in', none: 'Does not sign in', help: `An invite is sent to ${c.email}.` }] : []),
                ]}
                onSubmit={async (data) => {
                  const { employee } = await api.post<{ employee: string }>(`${url}/hire/`, { joined_on: data.joined_on, probation_ends_on: data.probation_ends_on || null, role: data.role || null })
                  await saved(`${c.name} is an employee now`)
                  void go(`/hr/employees/${employee}`)
                }}
              >
                <p className="text-ink-2">Their name, contact, job and department are copied. Set their salary after.</p>
              </FormModal>
            )}
          </>
        )
      }}
    </Loaded>
  )
}

const interviewColumns: Column<Interview>[] = [
  { head: 'Candidate', cell: (i) => <><p className="font-medium">{i.candidate}</p><p className="text-xs text-ink-2">{i.vacancy}</p></> },
  { head: 'When', cell: (i) => <><p>{when(i.at)}</p><p className="text-xs break-words text-ink-2">{/^https?:\/\//.test(i.place) ? <a href={i.place} target="_blank" rel="noreferrer" className="link">Open link</a> : i.place}</p></> },
  { head: 'Files', cell: (i) => <Files rows={i.files ?? []} none="None" /> },
  { head: 'My score', cell: (i) => (i.score ? <><p>{i.score} of 5</p><p className="text-xs text-ink-2">{i.feedback}</p></> : '–') },
]
export function MyInterviews() {
  const [ask, asked] = useAsk()
  return (
    <>
      <PageHead title="My interviews" note="People HR asked you to interview." />
      <DataList<Interview>
        url="/my-hr/interviews/"
        columns={[...interviewColumns, { head: 'Actions', right: true, cell: (i) => <Actions><Press about={i.candidate} onClick={() => ask({ title: `Interview of ${i.candidate}`, submit: 'Save', url: `/my-hr/interviews/${i.id}/score/`, done: 'Saved', values: { score: i.score ? String(i.score) : '', feedback: i.feedback }, fields: [{ name: 'score', label: 'Score', type: 'select', required: true, options: SCORES }, { name: 'feedback', label: 'What you think', type: 'textarea' }] })}>{i.score ? 'Change' : 'Give a score'}</Press></Actions> }]}
        empty="No interviews."
      />
      {asked}
    </>
  )
}
const SCORES = [['5', 'Excellent'], ['4', 'Good'], ['3', 'Fair'], ['2', 'Weak'], ['1', 'Poor']].map(([value, word]) => ({ value, label: `${value}, ${word.toLowerCase()}` }))
