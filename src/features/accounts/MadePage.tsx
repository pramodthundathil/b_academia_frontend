import { Link } from 'react-router'
import { DataList } from '../../components/DataList'
import { PageHead } from '../../components/ui'
import { money } from '../../lib/format'
import { useCan } from '../../lib/session'
import { day } from '../hr/options'
import { FileButton, Period, usePeriod, withPeriod } from './parts'
import type { Entry } from './types'

/** The register of all money that went out, or that came in, from the books themselves. */
export function MoneyMoved({ type }: { type: 'payment' | 'receipt' }) {
  const { query } = usePeriod()
  const isOut = type === 'payment'
  return (
    <>
      <Period><FileButton path={withPeriod('/accounts/entries/', query, { type })} /></Period>
      <DataList<Entry>
        key={type}
        url="/accounts/entries/"
        fixed={{ type }}
        also={['from', 'to', 'tab']}
        search="Search note, number or reference"
        columns={[
          { head: isOut ? 'Paid for' : 'Received for', cell: (e) => <><Link to={`/accounts/entries/${e.id}`} className="link">{e.note}</Link><p className="text-xs text-ink-2">{[e.code, e.reference].filter(Boolean).join(' · ')}</p>{e.reversed_by && <p className="text-xs font-medium text-warn">Undone by {e.reversed_by}</p>}</> },
          { head: 'Date', sort: 'date', cell: (e) => day(e.date) },
          { head: isOut ? 'Paid from' : 'Came into', cell: (e) => e.lines.filter((l) => Number(isOut ? l.credit : l.debit)).map((l) => l.name).join(', ') },
          { head: 'Amount', right: true, cell: (e) => <span className="font-medium">{money(e.total)}</span> },
        ]}
        empty={isOut ? 'Nothing was paid in these days.' : 'Nothing was received in these days.'}
      />
    </>
  )
}

export default function MadePage() {
  const can = useCan()
  return (
    <>
      <PageHead title="Payments made" note="All money that went out: salaries, claims, vendors, and payments typed by hand.">
        {can('payout.view') && <Link to="/accounts/payments" className="btn-main">Payments to make</Link>}
        {can('voucher.create') && <Link to="/accounts/vouchers/new?type=payment" className="btn-plain">Other payment</Link>}
      </PageHead>
      <MoneyMoved type="payment" />
    </>
  )
}
