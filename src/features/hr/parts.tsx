import type { ReactNode } from 'react'
import { useState } from 'react'
import { Link } from 'react-router'
import type { Column } from '../../components/DataList'
import type { Field } from '../../components/Form'
import { FormModal } from '../../components/Form'
import type { IconName } from '../../components/icons'
import { Icon } from '../../components/icons'
import { saved } from '../../components/toast'
import { Badge, Failed, Panel, Tile, Who } from '../../components/ui'
import { api } from '../../lib/api'
import { fileSize, money } from '../../lib/format'
import { useApi } from '../../lib/query'
import { useCan } from '../../lib/session'
import type { WorkFile } from '../../lib/types'
import { day, daysText, DOCUMENTS, employeeField, monthName, PAPERS, span, todayBox } from './options'
import type { Balance, Claim, EmployeeDocument, Kind, LeaveRequest, Payout, PayslipRow, Salary, Trail } from './types'

/** A name that opens the person's page, for those who may see it. */
export function Person({ name, id, note }: { name: string; id: string; note?: ReactNode }) {
  return <Who name={name} to={useCan()('staff.view') ? `/hr/employees/${id}` : undefined} note={note} />
}

export function NumberCard({ to, icon, value, label, tone }: { to: string; icon: IconName; value: ReactNode; label: string; tone?: 'warn' | 'bad' }) {
  const colour = tone === 'bad' ? 'bg-bad-bg text-bad' : tone === 'warn' ? 'bg-warn-bg text-warn' : 'bg-lilac text-link'
  return (
    <Link to={to} className="card-link flex items-center gap-4 p-4">
      <Tile icon={icon} className={`size-11 ${colour}`} />
      <span className="min-w-0">
        <span className="block font-display text-2xl font-semibold tabular-nums">{value}</span>
        <span className="block text-ink-2">{label}</span>
      </span>
    </Link>
  )
}

/** Buttons of a row, side by side. */
export const Actions = ({ children }: { children: ReactNode }) => <span className="inline-flex flex-wrap justify-end gap-x-4 gap-y-1">{children}</span>
export function Press({ bad, onClick, children, about }: { bad?: boolean; onClick: () => void; children: ReactNode; about?: string }) {
  return (
    <button type="button" aria-label={about ? `${String(children)}: ${about}` : undefined} className={bad ? 'font-medium text-bad hover:underline' : 'link'} onClick={onClick}>
      {children}
    </button>
  )
}

/** A question with fields, whose answer is sent to one address. */
export type Ask = { title: string; submit: string; danger?: boolean; url: string; done: string; fields?: Field[]; values?: Record<string, unknown>; about?: ReactNode; body?: (data: Record<string, unknown>) => unknown; /** POST when left out. */ how?: 'patch' | 'delete'; /** After it worked, before the page is read again. */ then?: () => unknown }
export function useAsk(): [(ask: Ask) => void, ReactNode] {
  const [ask, setAsk] = useState<Ask | null>(null)
  const close = () => setAsk(null)
  return [
    setAsk,
    ask && (
      <FormModal
        key={ask.url}
        title={ask.title}
        submit={ask.submit}
        danger={ask.danger}
        fields={ask.fields ?? []}
        values={ask.values}
        onClose={close}
        onSubmit={async (data) => {
          const body = ask.body ? ask.body(data) : data
          await (ask.how === 'delete' ? api.delete(ask.url) : ask.how === 'patch' ? api.patch(ask.url, body) : api.post(ask.url, body))
          close()
          await ask.then?.()
          await saved(ask.done)
        }}
      >
        {ask.about}
      </FormModal>
    ),
  ]
}

export const WHY: Field = { name: 'note', label: 'Reason', required: true, help: 'They are told this.' }

// --- approvals -----------------------------------------------------------------------------
const STEP = { later: 'not yet', waiting: 'waiting', approved: 'approved', declined: 'declined', cancelled: 'withdrawn' }
const STEP_ICON: Record<Trail['steps'][number]['status'], { icon: IconName; tone: string }> = {
  later: { icon: 'clock', tone: 'text-ink-2' },
  waiting: { icon: 'clock', tone: 'text-warn' },
  approved: { icon: 'check', tone: 'text-ok' },
  declined: { icon: 'close', tone: 'text-bad' },
  cancelled: { icon: 'close', tone: 'text-ink-2' },
}
/** Each step of an approval: who, and what they said. */
export function Steps({ of: trail }: { of: Trail | null }) {
  if (!trail) return null
  return (
    <ol className="mt-1.5 space-y-1 text-xs text-ink-2">
      {trail.steps.map((s, n) => (
        <li key={n} className="flex items-start gap-1.5">
          <Icon name={STEP_ICON[s.status].icon} className={`mt-0.5 size-3.5 shrink-0 ${STEP_ICON[s.status].tone}`} />
          <span>
            {s.by || s.label}: {STEP[s.status]}
            {s.note && `. ${s.note}`}
          </span>
        </li>
      ))}
    </ol>
  )
}

/** What the person who decides can change, by kind of request. */
export type Terms = { kind: Kind; amount?: string | null; months?: number | null; day?: string | null }
function termFields(t: Terms): { fields: Field[]; values: Record<string, unknown> } {
  const amount: Field = { name: 'amount', label: 'Amount', type: 'number', step: '0.01', min: 0.01, required: true }
  const note: Field = { name: 'note', label: 'Note', help: 'They are told this.' }
  if (t.kind === 'expense')
    return {
      values: { amount: t.amount, with_salary: false, note: '' },
      fields: [{ ...amount, label: 'Amount to pay' }, { name: 'with_salary', label: 'Pay it with the next salary', type: 'checkbox' }, { ...note, help: 'Needed when less is approved. They are told this.' }],
    }
  if (t.kind === 'loan') return { values: { amount: t.amount, months: t.months, note: '' }, fields: [amount, { name: 'months', label: 'Paid back in how many months', type: 'number', min: 1, step: '1', required: true }, note] }
  if (t.kind === 'resignation') return { values: { day: t.day, note: '' }, fields: [{ name: 'day', label: 'Last working day', type: 'date', required: true }, note] }
  return { values: { note: '' }, fields: [note] }
}

/** Approve and decline, for whoever the request waits for. */
export function Decide({ of: trail, name, terms, about, ask }: { of: Trail; name: string; terms: Terms; about: ReactNode; ask: (a: Ask) => void }) {
  if (!trail.can_act) return null
  const url = `/my-hr/approvals/${trail.id}`
  return (
    <>
      <Press about={name} onClick={() => ask({ title: `Approve for ${name}`, submit: 'Approve', url: `${url}/approve/`, done: 'Approved', about, ...termFields(terms) })}>Approve</Press>
      <Press bad about={name} onClick={() => ask({ title: `Decline for ${name}`, submit: 'Decline', danger: true, url: `${url}/decline/`, done: 'Declined', about, fields: [WHY] })}>Decline</Press>
    </>
  )
}

// --- what Accounts pays ------------------------------------------------------------------------
/** Where the payment is, in words. Nothing once it is paid: the record itself says so. */
export function PayoutNote({ of: p }: { of: Payout | null | undefined }) {
  if (!p || p.status === 'paid' || p.status === 'cancelled') return null
  const text = p.status === 'waiting' ? `With Accounts: waiting for ${p.waiting_for}` : p.status === 'approved' ? 'Accounts approved it and will pay' : `Accounts declined it${p.note ? `: ${p.note}` : ''}`
  return <p className={`mt-1 text-xs ${p.status === 'declined' ? 'font-medium text-bad' : 'text-ink-2'}`}>{text}</p>
}
export function PayoutActions({ of: p, name, ask }: { of: Payout | null | undefined; name: string; ask: (a: Ask) => void }) {
  if (!p) return null
  const about = <p>{name}: {money(p.amount)}.</p>
  return (
    <>
      {p.can_ask_again && <Press about={name} onClick={() => ask({ title: 'Send to Accounts again?', submit: 'Send again', url: `/accounts/payouts/${p.id}/again/`, done: 'Sent to Accounts', about })}>Send to Accounts again</Press>}
      {p.can_take_back && <Press bad about={name} onClick={() => ask({ title: 'Take it back from Accounts?', submit: 'Take back', danger: true, url: `/accounts/payouts/${p.id}/take-back/`, done: 'Taken back', about })}>Take back</Press>}
    </>
  )
}

// --- leave ------------------------------------------------------------------------------
export const leaveColumns: Column<LeaveRequest>[] = [
  { head: 'Leave', cell: (r) => <><p className="font-medium">{r.type}</p>{!r.is_paid && <p className="text-xs text-ink-2">Not paid</p>}</> },
  { head: 'When', sort: 'first', cell: (r) => <><p>{span(r)}</p><p className="text-xs text-ink-2">{daysText(r.days)}</p></> },
  { head: 'Reason', cell: (r) => r.reason || '–' },
  {
    head: 'Status',
    cell: (r) => (
      <>
        <Badge value={r.status}>{r.status === 'requested' ? 'Waiting' : undefined}</Badge>
        {r.approval ? <Steps of={r.approval} /> : r.decision_note && <p className="mt-1 text-xs text-ink-2">{r.decision_note}</p>}
      </>
    ),
  },
]
export function LeaveActions({ row: r, ask }: { row: LeaveRequest; ask: (a: Ask) => void }) {
  const url = `/hr/leave/${r.id}`
  const about = <p>{r.employee}: {r.type.toLowerCase()}, {span(r)} ({daysText(r.days)}).</p>
  const decides = useCan()('staff_leave.decide')
  return (
    <Actions>
      {r.status === 'requested' && r.approval && <Decide of={r.approval} name={r.employee} terms={{ kind: 'leave' }} about={about} ask={ask} />}
      {r.status === 'approved' && decides && <Press bad about={r.employee} onClick={() => ask({ title: 'Cancel leave', submit: 'Cancel leave', danger: true, url: `${url}/cancel/`, done: 'Leave cancelled', about, fields: [{ name: 'note', label: 'Note' }] })}>Cancel</Press>}
    </Actions>
  )
}

/** For HR with `employee`, which is approved at once; otherwise for the person themselves. */
export function LeaveForm({ forHr, employee, onClose }: { forHr?: boolean; employee?: string; onClose: () => void }) {
  return (
    <FormModal
      title={forHr ? 'Enter leave' : 'Ask for leave'}
      submit={forHr ? 'Save leave' : 'Send request'}
      onClose={onClose}
      fields={(v) => [
        ...(forHr && !employee ? [employeeField] : []),
        { name: 'type', label: 'Leave', type: 'picker', required: true, source: forHr ? '/hr/leave-types/?active=1' : '/my-hr/leave-types/', option: (t: { id: string; name: string; is_paid: boolean }) => ({ value: t.id, label: t.name, note: t.is_paid ? undefined : 'Not paid' }) },
        { name: 'half_day', label: 'Only half a day', type: 'checkbox' },
        { name: 'first', label: v.half_day ? 'Day' : 'First day', type: 'date', required: true },
        ...(v.half_day ? [] : [{ name: 'last', label: 'Last day', type: 'date' as const, required: true }]),
        { name: 'reason', label: 'Reason', type: 'textarea' },
      ]}
      onSubmit={async (data) => {
        await api.post(forHr ? '/hr/leave/' : '/my-hr/leave/', { ...data, ...(employee && { employee }), last: data.half_day ? data.first : data.last, half_day: !!data.half_day })
        onClose()
        await saved(forHr ? 'Leave saved' : 'Request sent')
      }}
    >
      <p className="text-ink-2">{forHr ? 'Leave you enter here is approved at once. ' : ''}Weekly offs and holidays are not counted.</p>
    </FormModal>
  )
}

// --- expense claims -----------------------------------------------------------------------
export function Files({ rows, none }: { rows: WorkFile[]; none: string }) {
  if (!rows.length) return <span className="text-ink-2">{none}</span>
  return (
    <ul>
      {rows.map((f) => (
        <li key={f.id}>
          <a href={f.link} target="_blank" rel="noreferrer" className="link break-all">{f.file_name}</a>
        </li>
      ))}
    </ul>
  )
}
export const claimColumns: Column<Claim>[] = [
  { head: 'What for', cell: (c) => <><p className="font-medium">{c.about}</p><p className="text-xs text-ink-2">{c.category}, {day(c.spent_on)}</p></> },
  { head: 'Receipts', cell: (c) => <Files rows={c.receipts} none="No receipt" /> },
  {
    head: 'Amount',
    sort: 'amount',
    right: true,
    cell: (c) => (
      <>
        <p className="font-medium tabular-nums">{money(c.approved_amount ?? c.amount)}</p>
        {c.approved_amount && Number(c.approved_amount) < Number(c.amount) && <p className="text-xs text-ink-2">of {money(c.amount)}</p>}
      </>
    ),
  },
  {
    head: 'Status',
    cell: (c) => (
      <>
        <Badge value={c.status}>{c.status_label}</Badge>
        <p className="mt-1 text-xs text-ink-2">
          {c.status === 'paid' ? `${c.payroll_month ? 'With the salary, ' : ''}${day(c.paid_on)}` : c.status === 'approved' && c.with_salary ? 'With the next salary' : c.decision_note}
        </p>
        {c.status === 'approved' && <PayoutNote of={c.payout} />}
        {c.status !== 'paid' && <Steps of={c.approval} />}
      </>
    ),
  },
]
export function ClaimActions({ row: c, ask }: { row: Claim; ask: (a: Ask) => void }) {
  const can = useCan()
  const url = `/hr/expenses/${c.id}`
  const about = <p>{c.employee}: {c.about}, {money(c.approved_amount ?? c.amount)}.</p>
  return (
    <Actions>
      {c.status === 'requested' && c.approval && <Decide of={c.approval} name={c.employee} terms={{ kind: 'expense', amount: c.amount }} about={about} ask={ask} />}
      {c.status === 'approved' && <PayoutActions of={c.payout} name={c.employee} ask={ask} />}
      {c.status === 'approved' && c.with_salary && !c.payroll_month && can('expense.decide') && (
        <Press about={c.employee} onClick={() => ask({ title: 'Pay it on its own?', submit: 'Send to Accounts', url: `${url}/send/`, done: 'Sent to Accounts', about: <>{about}<p className="mt-2 text-ink-2">It is then not added to the next salary.</p></> })}>Pay it now</Press>
      )}
      {c.status === 'approved' && can('expense.decide') && (
        <Press bad about={c.employee} onClick={() => ask({ title: 'Decline claim', submit: 'Decline', danger: true, url: `${url}/decline/`, done: 'Claim declined', about, fields: [WHY] })}>Decline</Press>
      )}
    </Actions>
  )
}
export function ClaimForm({ forHr, onClose }: { forHr?: boolean; onClose: () => void }) {
  return (
    <FormModal<Record<string, string> & { receipts?: FileList }>
      title={forHr ? 'Enter a claim' : 'Claim an expense'}
      submit={forHr ? 'Save claim' : 'Send claim'}
      onClose={onClose}
      fields={[
        ...(forHr ? [employeeField] : []),
        { name: 'category', label: 'Kind of expense', type: 'picker', required: true, source: forHr ? '/hr/expense-categories/?active=1' : '/my-hr/expense-categories/', option: (c: { id: string; name: string; most: string | null }) => ({ value: c.id, label: c.name, note: c.most ? `Up to ${money(c.most)}` : undefined }) },
        { name: 'about', label: 'What for', required: true },
        { name: 'spent_on', label: 'Spent on', type: 'date', required: true },
        { name: 'amount', label: 'Amount', type: 'number', step: '0.01', min: 0.01, required: true },
        { name: 'receipts', label: 'Receipts', type: 'file', accept: PAPERS, multiple: true, help: 'PDF or pictures, up to 10 files of 25 MB each.' },
      ]}
      onSubmit={async ({ receipts, ...data }) => {
        const body = new FormData()
        for (const [key, value] of Object.entries(data)) if (value) body.append(key, String(value))
        for (const file of receipts ?? []) body.append('receipts', file)
        await api.post(forHr ? '/hr/expenses/' : '/my-hr/expenses/', body)
        onClose()
        await saved(forHr ? 'Claim saved' : 'Claim sent')
      }}
    />
  )
}

// --- documents -------------------------------------------------------------------------------
export function Ends({ on }: { on: string | null }) {
  if (!on) return '–'
  const days = (Date.parse(on) - Date.parse(todayBox())) / 86_400_000
  return <span className={days < 0 ? 'font-medium text-bad' : days <= 30 ? 'font-medium text-warn' : ''}>{day(on)}{days < 0 ? ', expired' : ''}</span>
}
export const documentColumns: Column<EmployeeDocument>[] = [
  {
    head: 'Document',
    cell: (d) => (
      <>
        <a href={d.link} target="_blank" rel="noreferrer" className="link">{d.title || d.kind_label}</a>
        <p className="text-xs break-all text-ink-2">{d.title ? `${d.kind_label} · ` : ''}{d.file_name}, {fileSize(d.size)}</p>
      </>
    ),
  },
  { head: 'Expires', sort: 'expires', cell: (d) => <Ends on={d.expires_on} /> },
]
export function DocumentForm({ employee, onClose }: { employee?: string; onClose: () => void }) {
  return (
    <FormModal<Record<string, string> & { file: FileList }>
      title="Add document"
      submit="Upload"
      onClose={onClose}
      fields={[
        ...(employee ? [] : [employeeField]),
        { name: 'kind', label: 'Kind', type: 'select', required: true, options: DOCUMENTS },
        { name: 'title', label: 'Title', help: 'For example: B.Ed certificate.' },
        { name: 'expires_on', label: 'Expires on', type: 'date' },
        { name: 'file', label: 'File', type: 'file', accept: PAPERS, required: true, help: 'PDF, picture or Word, up to 25 MB.' },
      ]}
      onSubmit={async ({ file, ...data }) => {
        const body = new FormData()
        for (const [key, value] of Object.entries({ ...data, ...(employee && { employee }) })) if (value) body.append(key, value)
        body.append('file', file[0])
        await api.post('/hr/documents/', body)
        onClose()
        await saved('Document added')
      }}
    />
  )
}
export function AddButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className="btn-main" onClick={onClick}>
      <Icon name="plus" /> {children}
    </button>
  )
}

// --- balances and payslips ----------------------------------------------------------------------
export function Balances({ url, rows, action }: { url?: string; rows?: Balance[]; action?: ReactNode }) {
  const query = useApi<Balance[]>(url ?? null)
  const shown = rows ?? query.data
  if (!shown && query.error) return <Failed error={query.error} retry={query.refetch} />
  return (
    <Panel title={shown?.length ? `Leave left in ${shown[0].year}` : 'Leave left'} icon="calendar" action={action} className="mb-6">
      <ul className="grid gap-x-6 gap-y-5 p-5 sm:grid-cols-2 lg:grid-cols-4">
        {shown?.map((b) => (
          <li key={b.id}>
            <p className="text-xs text-ink-2">{b.name}</p>
            <p className="font-display text-xl font-semibold tabular-nums">{daysText(b.left)}</p>
            <p className="text-xs text-ink-2">{balanceNote(b)}</p>
          </li>
        ))}
      </ul>
    </Panel>
  )
}

/** For example: "12 a year, 2 carried over, 3 taken, 1 waiting". */
function balanceNote(b: Balance): string {
  const parts: [number, string][] = [[b.carried, 'carried over'], [b.adjusted, b.adjusted > 0 ? 'added' : 'taken away'], [b.taken, 'taken'], [b.waiting, 'waiting']]
  return [`${b.granted} for the year`, ...parts.filter(([n]) => n).map(([n, word]) => `${Math.abs(n)} ${word}`)].join(', ')
}

export const payslipColumns = (base: string): Column<PayslipRow>[] => [
  { head: 'Month', cell: (p) => <Link to={`${base}/${p.id}`} className="link">{monthName(p.month)}</Link> },
  { head: 'Days paid', right: true, cell: (p) => `${p.paid_days} of ${p.month_days}` },
  { head: 'Gross', right: true, cell: (p) => money(p.gross) },
  { head: 'Deductions', right: true, cell: (p) => money(p.deductions) },
  { head: 'Net pay', right: true, cell: (p) => <span className="font-medium">{money(p.net)}</span> },
  { head: 'Status', cell: (p) => <Badge value={p.status} /> },
]

export const salaryColumns: Column<Salary>[] = [
  { head: 'From', cell: (s) => <><p className="font-medium">{monthName(s.starts_on)}</p>{s.note && <p className="text-xs text-ink-2">{s.note}</p>}</> },
  {
    head: 'Each month',
    cell: (s) => (
      <ul>
        {s.lines.map((l) => (
          <li key={l.component} className="flex justify-between gap-6 sm:max-w-sm">
            <span>{l.name}</span>
            <span className="tabular-nums">{l.kind === 'deduction' && '− '}{money(l.amount)}</span>
          </li>
        ))}
      </ul>
    ),
  },
  { head: 'Gross', right: true, cell: (s) => <span className="font-medium">{money(s.gross)}</span> },
]
