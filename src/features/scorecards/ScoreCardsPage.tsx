import { PageHead } from '../../components/ui'
import { useCan } from '../../lib/session'
import { ScoreCardList } from './ScoreCardList'

export default function ScoreCardsPage() {
  const can = useCan()
  return (
    <>
      <PageHead title="Score cards" note={can('certificate.issue') ? 'Marks of every student. Open one to issue a certificate or a printed score card.' : 'Marks and answers of every student.'} />
      <ScoreCardList empty="No students enrolled yet." />
    </>
  )
}
