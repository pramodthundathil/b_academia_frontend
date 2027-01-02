import { useSearchParams } from 'react-router'
import { DataList } from '../../components/DataList'
import { PageHead } from '../../components/ui'
import { Tabs } from '../people/report'
import { MyLetters } from './LettersPage'
import { documentColumns } from './parts'
import type { EmployeeDocument } from './types'

export default function MyDocumentsPage() {
  const now = useSearchParams()[0].get('tab') ?? ''
  return (
    <>
      <PageHead title="My documents" note="What HR keeps about you. To add something, give it to HR." />
      <Tabs name="My documents" tabs={[{ key: '', label: 'Documents' }, { key: 'letters', label: 'Letters' }]} now={now} />
      {now === 'letters' ? <MyLetters /> : <DataList<EmployeeDocument> url="/my-hr/documents/" columns={documentColumns} empty="No documents yet." />}
    </>
  )
}
