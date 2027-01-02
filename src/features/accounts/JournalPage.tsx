import { Link } from 'react-router'
import { DataList } from '../../components/DataList'
import { PageHead } from '../../components/ui'
import { useCan } from '../../lib/session'
import { EntryCard } from './EntryPage'
import { ALL_LEDGERS, ENTRY_TYPES, FileButton, ledgerChoice, Period, usePeriod, withPeriod } from './parts'
import type { Entry } from './types'

/** Every entry with its debits and credits in full. */
export default function JournalPage() {
  const { query } = usePeriod()
  return (
    <>
      <PageHead title="Journal" note="Every posted entry with its debit and credit lines. HR, bills, invoices and payments write theirs here by themselves.">
        {useCan()('voucher.create') && <Link to="/accounts/vouchers/new?type=journal" className="btn-main">New journal</Link>}
      </PageHead>
      <Period><FileButton path={withPeriod('/accounts/entries/', query)} /></Period>
      <DataList<Entry>
        url="/accounts/entries/"
        also={['from', 'to']}
        search="Search note, number or reference"
        filters={[{ name: 'type', label: 'Kind', options: ENTRY_TYPES, isMenu: true }]}
        pickers={[{ name: 'ledger', label: 'Ledger', source: ALL_LEDGERS, option: ledgerChoice }]}
        line={(e) => <EntryCard of={e} bare />}
        empty="Nothing is posted in these days."
      />
    </>
  )
}
