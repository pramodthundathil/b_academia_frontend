import { Link } from 'react-router'
import { DataList } from '../../components/DataList'
import { PageHead } from '../../components/ui'
import { money } from '../../lib/format'
import { day } from '../hr/options'
import { ALL_LEDGERS, ENTRY_TYPES, FileButton, ledgerChoice, Period, usePeriod, withPeriod } from './parts'
import type { Entry } from './types'

/** Everything that is posted. Choosing a kind makes it the register of payments, receipts and so on. */
export default function DayBookPage() {
  const { query } = usePeriod()
  return (
    <>
      <PageHead title="Day book" note="Every posted entry, newest first. Nothing here can be changed: a mistake is undone by another entry." />
      <Period><FileButton path={withPeriod('/accounts/entries/', query)} /></Period>
      <DataList<Entry>
        url="/accounts/entries/"
        also={['from', 'to']}
        search="Search note, number or reference"
        filters={[{ name: 'type', label: 'Kind', options: ENTRY_TYPES }]}
        pickers={[{ name: 'ledger', label: 'Ledger', source: ALL_LEDGERS, option: ledgerChoice }]}
        columns={[
          { head: 'Entry', cell: (e) => <><Link to={`/accounts/entries/${e.id}`} className="link">{e.note}</Link><p className="text-xs text-ink-2">{[e.code, e.type_label, e.reference].filter(Boolean).join(' · ')}</p>{e.reversed_by && <p className="text-xs font-medium text-warn">Undone by {e.reversed_by}</p>}</> },
          { head: 'Date', sort: 'date', cell: (e) => day(e.date) },
          { head: 'Ledgers', cell: (e) => <p className="text-ink-2">{e.lines.map((l) => l.name).join(', ')}</p> },
          { head: 'Amount', right: true, cell: (e) => <span className="font-medium">{money(e.total)}</span> },
        ]}
        empty="Nothing is posted in these days."
      />
    </>
  )
}
