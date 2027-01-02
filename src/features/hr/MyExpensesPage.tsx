import { DataList } from '../../components/DataList'
import { PageHead } from '../../components/ui'
import { money } from '../../lib/format'
import { useNew } from '../../lib/hooks'
import { AddButton, claimColumns, ClaimForm, Press, useAsk } from './parts'
import type { Claim } from './types'

export default function MyExpensesPage() {
  const [adding, setAdding] = useNew()
  const [ask, asked] = useAsk()
  return (
    <>
      <PageHead title="My expenses" note="Money you spent for the academy.">
        <AddButton onClick={() => setAdding(true)}>Claim an expense</AddButton>
      </PageHead>
      <DataList<Claim>
        url="/my-hr/expenses/"
        columns={[
          ...claimColumns,
          {
            head: 'Actions',
            right: true,
            cell: (c) => c.status === 'requested' && <Press bad about={c.about} onClick={() => ask({ title: 'Withdraw claim?', submit: 'Withdraw', danger: true, url: `/my-hr/expenses/${c.id}/withdraw/`, done: 'Claim withdrawn', about: <p>{c.about}, {money(c.amount)}.</p> })}>Withdraw</Press>,
          },
        ]}
        empty="You have no claims yet."
      />
      {asked}
      {adding && <ClaimForm onClose={() => setAdding(false)} />}
    </>
  )
}
