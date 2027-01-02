import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { DataList, type Column } from '../../components/DataList'
import { FormModal } from '../../components/Form'
import { act, saved } from '../../components/toast'
import { Badge, Crumb, Loaded, PageHead } from '../../components/ui'
import { api, messageOf } from '../../lib/api'
import type { Choice } from '../../lib/choices'
import { useApi } from '../../lib/query'
import { Tabs } from '../people/report'
import { day, employeeChoice, employeeField, todayBox } from './options'
import { Actions, AddButton, Person, Press, useAsk } from './parts'
import { ACTIVE, inUse, NAME, SetUp } from './SetUp'
import type { Criterion, Goal, Review, ReviewRow, Round } from './types'

const STATUS = { self: { word: 'Own part to do', tone: 'pending' }, manager: { word: 'With the reviewer', tone: 'pending' }, done: { word: 'Done', tone: 'completed' } }
const ReviewStatus = ({ of: r }: { of: ReviewRow }) => <Badge value={r.is_open || r.status === 'done' ? STATUS[r.status].tone : 'ended'}>{r.is_open || r.status === 'done' ? STATUS[r.status].word : 'Closed'}</Badge>
const rating = (n: number | null) => (n === null ? '–' : `${n.toFixed(1)} of 5`)

export default function PerformancePage() {
  const now = useSearchParams()[0].get('tab') ?? ''
  return (
    <>
      <PageHead title="Performance" note="Reviews of everyone’s work, and their goals." />
      <Tabs name="Performance" tabs={[{ key: '', label: 'Reviews' }, { key: 'rounds', label: 'Rounds' }, { key: 'goals', label: 'Goals' }, { key: 'questions', label: 'What is rated' }]} now={now} />
      {now === '' && <Reviews />}
      {now === 'rounds' && <Rounds />}
      {now === 'goals' && <Goals url="/hr/goals/" />}
      {now === 'questions' && (
        <SetUp<Criterion>
          url="/hr/criteria/" one="line" also={['tab']} start={{ whom: '', weight: 1, is_active: true }} empty="Nothing yet."
          note="Everyone is rated from 1 to 5 on these. A round keeps the lines it was started with."
          columns={[{ head: 'For', cell: (c) => ({ '': 'Everyone', trainer: 'Trainers', staff: 'Everyone but trainers' })[c.whom] }, { head: 'Counts', right: true, cell: (c) => `${c.weight} ×` }, { head: 'Status', cell: inUse }]}
          fields={[NAME, { name: 'whom', label: 'For', type: 'select', options: [{ value: 'trainer', label: 'Trainers' }, { value: 'staff', label: 'Everyone but trainers' }], help: 'Choose nothing for everyone.' }, { name: 'weight', label: 'Counts how many times', type: 'number', min: 1, step: '1', required: true }, ACTIVE]}
        />
      )}
    </>
  )
}

const reviewColumns: Column<ReviewRow>[] = [
  { head: 'Rating', sort: 'rating', right: true, cell: (r) => <span className="font-medium">{rating(r.rating)}</span> },
  { head: 'Status', cell: (r) => <ReviewStatus of={r} /> },
]

function Reviews() {
  const [ask, asked] = useAsk()
  return (
    <>
      <DataList<ReviewRow>
        url="/hr/reviews/"
        search="Search name"
        kpis={[
          { show: 'own_part', label: 'Own part to do', icon: 'user' },
          { show: 'manager', label: 'With the reviewer', icon: 'clock', tone: 'warn' },
          { show: 'done', label: 'Done', icon: 'check', tone: 'ok' },
          { show: 'advice', label: 'With a suggestion', icon: 'award' },
        ]}
        pickers={[{ name: 'round', label: 'Round', source: '/hr/review-rounds/', option: (r: Round): Choice => ({ value: r.id, label: r.name }) }, { name: 'employee', label: 'Employee', source: '/hr/employees/', option: employeeChoice }]}
        columns={[
          { head: 'Employee', cell: (r) => <Person name={r.employee} id={r.employee_id} note={r.department} /> },
          { head: 'Round', cell: (r) => r.round },
          { head: 'Reviewer', cell: (r) => r.reviewer || <span className="text-ink-2">HR</span> },
          ...reviewColumns,
          { head: 'Suggested', cell: (r) => (r.advice_label ? `${r.advice_label}${r.raise_percent ? `, ${Number(r.raise_percent)}%` : ''}` : '–') },
          {
            head: 'Actions',
            right: true,
            cell: (r) => (
              <Actions>
                {r.is_open && r.status !== 'done' && <Press about={r.employee} onClick={() => ask({ title: 'Who reviews them?', submit: 'Save', url: `/hr/reviews/${r.id}/reviewer/`, done: 'Reviewer changed', fields: [{ ...employeeField, name: 'reviewer', label: 'Reviewer' }], about: <p>{r.employee}, {r.round}.</p> })}>Change reviewer</Press>}
                <Link to={`/hr/performance/reviews/${r.id}`} aria-label={`Open review of ${r.employee}`} className="link">Open</Link>
              </Actions>
            ),
          },
        ]}
        empty="No reviews yet. Start a round first."
      />
      {asked}
    </>
  )
}

function Rounds() {
  const [adding, setAdding] = useState(false)
  const [ask, asked] = useAsk()
  // Early in a year it is the last one that is looked back on.
  const [year] = useState(() => new Date().getFullYear() - (new Date().getMonth() < 6 ? 1 : 0))
  return (
    <>
      <DataList<Round>
        url="/hr/review-rounds/"
        also={['tab']}
        action={<AddButton onClick={() => setAdding(true)}>Start a round</AddButton>}
        columns={[
          { head: 'Round', cell: (r) => <Link to={`/hr/performance?round=${r.id}`} className="link">{r.name}</Link> },
          { head: 'For', cell: (r) => `${day(r.first)} to ${day(r.last)}` },
          { head: 'Done', right: true, cell: (r) => `${r.done} of ${r.people}` },
          { head: 'Status', cell: (r) => <Badge value={r.is_open ? 'active' : 'ended'}>{r.is_open ? 'Open' : 'Closed'}</Badge> },
          {
            head: 'Actions',
            right: true,
            cell: (r) => (
              <Actions>
                <Press about={r.name} onClick={() => act(() => api.post(`/hr/review-rounds/${r.id}/state/`, { is_open: !r.is_open }), r.is_open ? 'Round closed' : 'Round opened')}>{r.is_open ? 'Close' : 'Open again'}</Press>
                <Press bad about={r.name} onClick={() => ask({ title: `Delete ${r.name}?`, submit: 'Delete', danger: true, url: `/hr/review-rounds/${r.id}/`, how: 'delete', done: 'Round deleted', about: <p>This works only while nobody has started.</p> })}>Delete</Press>
              </Actions>
            ),
          },
        ]}
        empty="No rounds yet."
      />
      {asked}
      {adding && (
        <FormModal title="Start a round of reviews" submit="Start and tell everyone" onClose={() => setAdding(false)} values={{ name: String(year), first: `${year}-01-01`, last: [`${year}-12-31`, todayBox()].sort()[0] }} fields={[{ ...NAME, help: 'For example: 2026, or January 2027.' }, { name: 'first', label: 'Work from', type: 'date', required: true }, { name: 'last', label: 'Until', type: 'date', required: true }]}
          onSubmit={async (data) => { await api.post('/hr/review-rounds/', data); setAdding(false); await saved('Round started') }}>
          <p className="text-ink-2">Everyone who works here gets a review. They rate themselves first, then their manager, or the head of their department, rates them. HR does those without either.</p>
        </FormModal>
      )}
    </>
  )
}

const number = (v: string) => Number(v).toLocaleString('en-IN')
function goalColumns(): Column<Goal>[] {
  return [
    { head: 'Goal', cell: (g) => <><p className="font-medium">{g.name}</p><p className="text-xs text-ink-2">by {day(g.due_on)}</p></> },
    {
      head: 'Reached',
      cell: (g) => {
        const part = Math.min(100, Math.round((Number(g.reached) / Number(g.target)) * 100))
        return (
          <div className="min-w-36">
            <p className="tabular-nums">{number(g.reached)} of {number(g.target)} {g.unit}</p>
            <span aria-hidden className="mt-1.5 block h-2 rounded-full bg-canvas"><span className={`block h-2 rounded-full ${part >= 100 ? 'bg-ok' : 'bg-link'}`} style={{ width: `${part}%` }} /></span>
          </div>
        )
      },
    },
  ]
}

/** For HR, or for a manager with the goals of their team. */
function Goals({ url, team }: { url: string; team?: boolean }) {
  const [edit, setEdit] = useState<Goal | 'new' | null>(null)
  const [ask, asked] = useAsk()
  const old = edit === 'new' ? null : edit
  const who = team ? { ...employeeField, source: '/my-hr/team-goals/team/', option: (e: { id: string; name: string }): Choice => ({ value: e.id, label: e.name }) } : employeeField
  return (
    <>
      <DataList<Goal>
        url={url}
        also={['tab']}
        search="Search name or goal"
        kpis={[{ show: 'open', label: 'Open', icon: 'clock' }, { show: 'achieved', label: 'Reached', icon: 'check', tone: 'ok' }, { show: 'missed', label: 'Missed', icon: 'alert', tone: 'bad' }]}
        action={<AddButton onClick={() => setEdit('new')}>Set a goal</AddButton>}
        columns={[
          { head: 'Employee', cell: (g) => <span className="font-medium">{g.employee_name}</span> },
          ...goalColumns(),
          { head: 'Actions', right: true, cell: (g) => <Actions><Press about={`${g.name}, ${g.employee_name}`} onClick={() => setEdit(g)}>Edit</Press><Press bad about={`${g.name}, ${g.employee_name}`} onClick={() => ask({ title: 'Delete goal?', submit: 'Delete', danger: true, url: `${url}${g.id}/`, how: 'delete', done: 'Goal deleted', about: <p>{g.employee_name}: {g.name}.</p> })}>Delete</Press></Actions> },
        ]}
        empty="No goals yet."
      />
      {asked}
      {edit && (
        <FormModal<Record<string, unknown>>
          title={old ? 'Edit goal' : 'Set a goal'}
          submit="Save"
          onClose={() => setEdit(null)}
          values={old ? { ...old } : {}}
          fields={[
            ...(old ? [] : [who]),
            { ...NAME, label: 'Goal', help: 'For example: new admissions.' },
            { name: 'target', label: 'Target', type: 'number', min: 0.01, step: '0.01', required: true },
            ...(old ? [{ name: 'reached', label: 'Reached so far', type: 'number' as const, min: 0, step: '0.01', required: true }] : []),
            { name: 'unit', label: 'Counted in', help: 'For example: students, or %.' },
            { name: 'due_on', label: 'By', type: 'date', required: true },
          ]}
          onSubmit={async (data) => { await (old ? api.patch(`${url}${old.id}/`, data) : api.post(url, data)); setEdit(null); await saved('Goal saved') }}
        />
      )}
    </>
  )
}

export function MyReviewsPage() {
  const now = useSearchParams()[0].get('tab') ?? ''
  return (
    <>
      <PageHead title="Reviews" note="Your own reviews, and those you write for your team." />
      <Tabs name="Reviews" tabs={[{ key: '', label: 'My reviews' }, { key: 'team', label: 'My team' }]} now={now} />
      {now === 'team' ? (
        <DataList<ReviewRow> key="team" url="/my-hr/team-reviews/" also={['tab']} search="Search name" filters={[{ name: 'show', label: 'Show', options: [{ value: 'manager', label: 'To write' }, { value: 'done', label: 'Done' }] }]} columns={[{ head: 'Employee', cell: (r) => <Link to={`/my-hr/reviews/team/${r.id}`} className="link">{r.employee}</Link> }, { head: 'Round', cell: (r) => r.round }, ...reviewColumns]} empty="Nobody to review." />
      ) : (
        <DataList<ReviewRow> key="own" url="/my-hr/reviews/" columns={[{ head: 'Round', cell: (r) => <Link to={`/my-hr/reviews/${r.id}`} className="link">{r.round}</Link> }, { head: 'Reviewer', cell: (r) => r.reviewer || 'HR' }, ...reviewColumns.map((c) => ({ ...c, sort: undefined }))]} empty="No reviews yet." />
      )}
    </>
  )
}

export function MyGoalsPage() {
  const now = useSearchParams()[0].get('tab') ?? ''
  const [ask, asked] = useAsk()
  return (
    <>
      <PageHead title="Goals" note="Keep how far you are up to date." />
      <Tabs name="Goals" tabs={[{ key: '', label: 'My goals' }, { key: 'team', label: 'My team' }]} now={now} />
      {now === 'team' ? (
        <Goals key="team" team url="/my-hr/team-goals/" />
      ) : (
        <DataList<Goal> key="own" url="/my-hr/goals/" columns={[...goalColumns(), { head: 'Actions', right: true, cell: (g) => <Press about={g.name} onClick={() => ask({ title: g.name, submit: 'Save', url: `/my-hr/goals/${g.id}/reached/`, done: 'Saved', values: { reached: g.reached }, fields: [{ name: 'reached', label: `Reached so far, of ${number(g.target)} ${g.unit}`, type: 'number', min: 0, step: '0.01', required: true }] })}>Update</Press> }]} empty="No goals yet." />
      )}
      {asked}
    </>
  )
}

const ADVICE = [['', 'Nothing'], ['raise', 'A raise'], ['promotion', 'A promotion'], ['training', 'Training'], ['watch', 'Help to improve']]

type Who = 'own' | 'team' | 'hr'
const PLACES: Record<Who, { api: string; back: string; name: string }> = {
  own: { api: '/my-hr/reviews/', back: '/my-hr/reviews', name: 'My reviews' },
  team: { api: '/my-hr/team-reviews/', back: '/my-hr/reviews?tab=team', name: 'My team' },
  hr: { api: '/hr/reviews/', back: '/hr/performance', name: 'Performance' },
}

/** One review: the person's own part, then the reviewer's. */
function ReviewPage({ who }: { who: Who }) {
  const { id } = useParams()
  const place = PLACES[who]
  return (
    <Loaded query={useApi<Review>(`${place.api}${id}/`)}>
      {(r) => (
        <>
          <Crumb to={place.back}>{place.name}</Crumb>
          <PageHead title={<span className="flex flex-wrap items-center gap-4">{who === 'own' ? r.round : r.employee} <ReviewStatus of={r} /></span>} note={who === 'own' ? `Reviewed by ${r.reviewer || 'HR'}` : r.round}>
            {r.rating !== null && <p className="font-display text-2xl font-semibold tabular-nums">{rating(r.rating)}</p>}
          </PageHead>
          {/* Starts again when the status changes. */}
          <ReviewForm key={r.status} review={r} who={who} url={`${place.api}${id}/`} back={place.back} />
        </>
      )}
    </Loaded>
  )
}
export const MyReviewPage = () => <ReviewPage who="own" />
export const TeamReviewPage = () => <ReviewPage who="team" />
export const HrReviewPage = () => <ReviewPage who="hr" />

function ReviewForm({ review: r, who, url, back }: { review: Review; who: Who; url: string; back: string }) {
  const go = useNavigate()
  const field = who === 'own' ? 'own' : 'given'
  const canWrite = r.is_open && (who === 'own' ? r.status === 'self' : true)
  const [scores, setScores] = useState<Record<string, number>>(() => Object.fromEntries(r.scores.flatMap((s) => (s[field] ? [[s.id, s[field]]] : []))))
  const [text, setText] = useState(who === 'own' ? r.own_words : r.feedback)
  const [advice, setAdvice] = useState(r.advice ?? '')
  const [raise, setRaise] = useState(r.raise_percent ?? '')
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const send = async () => {
    if (r.scores.some((s) => !scores[s.id])) return setProblem('Give a rating for each line.')
    setBusy(true)
    try {
      await api.post(`${url}${who === 'own' ? 'own' : 'rate'}/`, who === 'own' ? { scores, own_words: text } : { scores, feedback: text, advice, raise_percent: raise || null })
      await saved('Review sent')
      void go(back)
    } catch (error) {
      setProblem(messageOf(error))
      setBusy(false)
    }
  }
  const other = who === 'own' ? 'given' : 'own'
  return (
    <div className="card max-w-3xl space-y-6">
      {who !== 'own' && r.status === 'self' && r.is_open && <p className="rounded-xl bg-warn-bg px-4 py-3">They have not done their own part yet. You can still do yours.</p>}
      {canWrite && <p className="text-ink-2">1 is poor, 3 is fair, 5 is excellent.</p>}
      <ul className="divide-y divide-line">
        {r.scores.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-4">
            <div>
              <p className="font-medium">{s.name}</p>
              {s[other] !== null && <p className="text-xs text-ink-2">{who === 'own' ? 'Reviewer' : 'They said'}: {s[other]} of 5</p>}
            </div>
            {canWrite ? (
              <div role="radiogroup" aria-label={s.name} className="pills">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} type="button" role="radio" aria-checked={scores[s.id] === n} aria-current={scores[s.id] === n ? 'true' : undefined} className="pill tabular-nums" onClick={() => setScores((old) => ({ ...old, [s.id]: n }))}>{n}</button>
                ))}
              </div>
            ) : (
              <span className="tabular-nums">{s[field] ? `${s[field]} of 5` : '–'}</span>
            )}
          </li>
        ))}
      </ul>
      {who !== 'own' && r.own_words && <div><h2 className="text-base">In their own words</h2><p className="mt-1 whitespace-pre-line">{r.own_words}</p></div>}
      {who === 'own' && r.feedback && <div><h2 className="text-base">From your reviewer</h2><p className="mt-1 whitespace-pre-line">{r.feedback}</p></div>}
      {canWrite ? (
        <>
          <label className="block">
            <span className="mb-1.5 block font-medium">{who === 'own' ? 'In your own words' : 'Feedback they will read'} <span className="font-normal text-ink-2">(optional)</span></span>
            <textarea rows={5} maxLength={3000} className="input" value={text} onChange={(e) => setText(e.target.value)} />
          </label>
          {who !== 'own' && (
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block font-medium">Suggest to HR</span>
                <select className="input" value={advice} onChange={(e) => setAdvice(e.target.value)}>{ADVICE.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
                <span className="mt-1 block text-xs text-ink-2">They do not see this.</span>
              </label>
              {['raise', 'promotion'].includes(advice) && (
                <label className="block">
                  <span className="mb-1.5 block font-medium">Raise (%) <span className="font-normal text-ink-2">(optional)</span></span>
                  <input type="number" min={0} max={200} step="0.5" className="input" value={raise} onChange={(e) => setRaise(e.target.value)} />
                </label>
              )}
            </div>
          )}
          {problem && <p role="alert" className="rounded-xl bg-bad-bg px-4 py-3 text-bad">{problem}</p>}
          <button type="button" className="btn-main w-full sm:w-auto" disabled={busy} onClick={() => void send()}>{busy ? 'Please wait…' : who === 'own' ? 'Send to my reviewer' : 'Finish review'}</button>
        </>
      ) : (
        who === 'own' && r.own_words && <div><h2 className="text-base">In your own words</h2><p className="mt-1 whitespace-pre-line">{r.own_words}</p></div>
      )}
    </div>
  )
}
