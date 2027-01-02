import { DataList } from '../../components/DataList'
import { PageHead } from '../../components/ui'
import { label, when } from '../../lib/format'
import { usePeriod } from './parts'
import type { AuditRow } from './types'

const WHAT = [{ value: 'ledger.voucher', label: 'Vouchers' }, { value: 'ledger.payout', label: 'Payments' }, { value: 'ledger.ledger', label: 'Ledgers' }, { value: 'ledger.books', label: 'Settings, openings and files' }, { value: 'ledger.year', label: 'Years' }]
const text = (v: unknown): string => (v === null || v === undefined || v === '' ? 'nothing' : v === true ? 'yes' : v === false ? 'no' : Array.isArray(v) ? v.map(text).join('; ') : typeof v === 'object' ? Object.entries(v).map(([k, x]) => `${k} ${text(x)}`).join('; ') : String(v))

/** Who did what in the books. It only grows. */
export default function AuditPage() {
  const { from, to, set } = usePeriod()
  return (
    <>
      <PageHead title="Audit trail" note="Who did what, and when. Nothing here can be changed or deleted. The last 90 days are shown unless you choose others." />
      <div className="mb-4 flex flex-wrap gap-3">
        <label><span className="mb-1 block text-xs text-ink-2">From</span><input type="date" className="input w-auto" value={from} onChange={(e) => set({ from: e.target.value })} /></label>
        <label><span className="mb-1 block text-xs text-ink-2">Until</span><input type="date" className="input w-auto" value={to} onChange={(e) => set({ to: e.target.value })} /></label>
      </div>
      <DataList<AuditRow>
        url="/accounts/audit/"
        also={['from', 'to']}
        search="Search person, record or reason"
        filters={[{ name: 'what', label: 'About', options: WHAT, isMenu: true }]}
        columns={[
          { head: 'What', cell: (r) => <><p className="font-medium">{label(r.action.replace('.', '_'))}</p><p className="text-xs text-ink-2">{r.what}</p></> },
          { head: 'Who', cell: (r) => <><p>{r.by || 'The system'}</p><p className="text-xs text-ink-2">{when(r.created_at)}</p></> },
          { head: 'Changes', cell: (r) => <><ul className="text-xs">{r.changes.map((c) => <li key={c.field}><span className="text-ink-2">{label(c.field)}:</span> {c.old === undefined || c.old === null ? text(c.new) : `${text(c.old)} → ${text(c.new)}`}</li>)}</ul>{r.reason && <p className="mt-1 text-xs">Reason: {r.reason}</p>}</> },
        ]}
        empty="Nothing in these days."
      />
    </>
  )
}
