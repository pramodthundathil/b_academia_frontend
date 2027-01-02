import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { DataList } from '../../components/DataList'
import { Badge, Details, Loaded, Modal, PageHead } from '../../components/ui'
import { money, when } from '../../lib/format'
import { useApi } from '../../lib/query'
import { Tabs } from '../people/report'
import { day, DETAILS } from './options'
import type { Terms } from './parts'
import { VoucherLines } from '../accounts/parts'
import { Actions, Decide, Files, Press, Steps, useAsk } from './parts'
import type { About, InboxItem } from './types'

/** What waits for this person, whatever their role, and what they decided before. */
export default function ApprovalsPage() {
  const decided = useSearchParams()[0].get('tab') === 'decided'
  const [open, setOpen] = useState<InboxItem | null>(null)
  return (
    <>
      <PageHead title="Approvals" note="Requests that wait for your answer, oldest first." />
      <Tabs name="Approvals" tabs={[{ key: '', label: 'Waiting for me' }, { key: 'decided', label: 'Decided by me' }]} now={decided ? 'decided' : ''} />
      <DataList<InboxItem>
        key={String(decided)}
        url="/my-hr/approvals/"
        search="Search name or request"
        also={['tab']}
        fixed={decided ? { show: 'decided' } : undefined}
        columns={[
          { head: 'Who', cell: (r) => <><p className="font-medium">{r.employee}</p><p className="text-xs text-ink-2">{r.kind_label}</p></> },
          { head: 'Request', cell: (r) => <><p>{r.summary}</p><p className="mt-1 text-xs text-ink-2">Sent {when(r.asked_at)}</p></> },
          { head: 'Steps', cell: (r) => <Steps of={r.approval} /> },
          decided
            ? { head: 'My answer', cell: (r) => <><Badge value={r.status} />{r.result !== r.status && <p className="mt-1 text-xs text-ink-2">In the end: {r.result === 'waiting' ? 'still waiting' : r.result}</p>}</> }
            : { head: 'Actions', right: true, cell: (r) => <Press about={`${r.employee}, ${r.kind_label}`} onClick={() => setOpen(r)}>Decide</Press> },
        ]}
        empty={decided ? 'You have not decided anything yet.' : 'Nothing waits for you.'}
      />
      {open && <Look item={open} onClose={() => setOpen(null)} />}
    </>
  )
}

/** Everything about one request, and the two answers. */
function Look({ item, onClose }: { item: InboxItem; onClose: () => void }) {
  const [ask, asked] = useAsk()
  const query = useApi<About>(`/my-hr/approvals/${item.approval.id}/`)
  // One window at a time: the answer takes the place of this one.
  if (asked) return asked
  return (
    <Modal title={`${item.kind_label}: ${item.employee}`} onClose={onClose}>
      <div className="space-y-5">
        <p>{item.summary}</p>
        <Loaded query={query}>
          {(a) => {
            const r = a.request
            const v = a.voucher
            const terms: Terms = { kind: item.kind, amount: a.amount ?? r?.amount, months: r?.months, day: r?.day }
            const changes = Object.entries(r?.data.changes ?? {})
            return (
              <>
                {a.left !== undefined && <Details items={[[`${a.leave} left`, `${a.left} days${a.waiting ? `, of which ${a.waiting} asked for and not yet approved` : ''}`]]} />}
                {v && <VoucherLines of={v} />}
                {a.bill && <Details items={[['Vendor', a.bill.party_name], ['Bill', `${a.bill.number}, ${day(a.bill.day)}`], ['Due', day(a.bill.due_on)], ...a.bill.lines.map((l): [string, string] => [l.detail, money(l.amount)]), ['The bill itself', <Files key="files" rows={a.bill.files} none="No file attached" />]]} />}
                {a.receipts && <Details items={[['Amount', money(a.amount!)], ['Bills and receipts', <Files key="files" rows={a.receipts} none="No receipt" />]]} />}
                {changes.length > 0 && <Details items={changes.map(([name, value]) => [`New: ${DETAILS[name] ?? name}`, value || 'Nothing'])} />}
                {(r?.data.in_time || r?.data.out_time) && <Details items={[['Came', r.data.in_time?.slice(0, 5)], ['Went', r.data.out_time?.slice(0, 5)]]} />}
                <Steps of={item.approval} />
                <div className="border-t border-line pt-4 text-right">
                  <Actions>
                    <Decide of={item.approval} name={item.employee} terms={terms} about={<p>{item.summary}</p>} ask={(q) => ask({ ...q, then: onClose })} />
                  </Actions>
                </div>
              </>
            )
          }}
        </Loaded>
      </div>
    </Modal>
  )
}
