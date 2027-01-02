import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { DataList } from '../../components/DataList'
import { Form, FormModal } from '../../components/Form'
import { saved } from '../../components/toast'
import { Crumb, Loaded, Modal, PageHead } from '../../components/ui'
import { RichText } from '../../components/RichText'
import { api } from '../../lib/api'
import { namedChoice } from '../../lib/choices'
import { useNew } from '../../lib/hooks'
import { useApi } from '../../lib/query'
import { useMe } from '../../lib/session'
import { day, employeeChoice, employeeField } from './options'
import { AddButton } from './parts'
import type { Letter, LetterRow } from './types'

const columns = (base: string) => [
  { head: 'Letter', cell: (l: LetterRow) => <><Link to={`${base}/${l.id}`} className="link">{l.title}</Link><p className="text-xs text-ink-2">Number {l.number}</p></> },
  { head: 'Date', sort: base === '/hr/letters' ? 'day' : undefined, cell: (l: LetterRow) => day(l.day) },
]

export default function LettersPage() {
  const [adding, setAdding] = useNew()
  return (
    <>
      <PageHead title="Letters" note="Offer, confirmation, experience, relieving and other letters. Change the templates in HR settings.">
        <AddButton onClick={() => setAdding(true)}>Write a letter</AddButton>
      </PageHead>
      <DataList<LetterRow>
        url="/hr/letters/"
        search="Search name or letter"
        pickers={[{ name: 'employee', label: 'Employee', source: '/hr/employees/', option: employeeChoice }]}
        columns={[...columns('/hr/letters'), { head: 'Employee', cell: (l) => l.employee }, { head: 'Written by', cell: (l) => l.by || '–' }]}
        empty="No letters yet."
      />
      {adding && <LetterForm onClose={() => setAdding(false)} />}
    </>
  )
}

type Filled = { title: string; body: string; day: string }

/** First who and which template, then the words, which can be changed before it is given. */
function LetterForm({ onClose }: { onClose: () => void }) {
  const go = useNavigate()
  const [ready, setReady] = useState<(Filled & { employee: string }) | null>(null)
  if (!ready)
    return (
      <FormModal<{ employee: string; template: string }>
        title="Write a letter"
        submit="Next"
        onClose={onClose}
        // Those who left need letters too.
        fields={[{ ...employeeField, source: '/hr/employees/' }, { name: 'template', label: 'Letter', type: 'picker', required: true, source: '/hr/letter-templates/', option: namedChoice }]}
        onSubmit={async (data) => setReady({ ...(await api.post<Filled>('/hr/letters/fill/', data)), employee: data.employee })}
      />
    )
  return (
    <Modal title="Check the letter" onClose={onClose}>
      <Form<Filled>
        values={ready}
        submit="Give the letter"
        onCancel={onClose}
        fields={[{ name: 'title', label: 'Title', required: true }, { name: 'day', label: 'Date', type: 'date', required: true }, { name: 'body', label: 'Letter', type: 'rich', required: true }]}
        onSubmit={async (data) => {
          const made = await api.post<Letter>('/hr/letters/', { ...data, employee: ready.employee })
          await saved('Letter given')
          void go(`/hr/letters/${made.id}`)
        }}
      >
        <p className="text-ink-2">A line __________ is something their record does not have. The letter cannot be changed once given; they are told and can print it.</p>
      </Form>
    </Modal>
  )
}

const Paper = ({ url, back, name }: { url: string; back: string; name: string }) => {
  const me = useMe()
  return (
    <Loaded query={useApi<Letter>(url)}>
      {(l) => (
        <>
          <div>
            <Crumb to={back}>{name}</Crumb>
            <PageHead title={l.title} note={`${l.employee}, ${day(l.day)}`}>
              <button type="button" className="btn-main" onClick={() => window.print()}>Print or save as PDF</button>
            </PageHead>
          </div>
          <article className="paper card max-w-3xl space-y-8 sm:p-10">
            <header className="border-b border-line pb-4">
              <p className="font-display text-xl font-semibold">{me.academy.name}</p>
            </header>
            <p className="flex flex-wrap justify-between gap-4"><span>Ref: {l.number}</span><span>{day(l.day)}</span></p>
            <h2 className="text-center text-lg">{l.title}</h2>
            <RichText html={l.body} />
            <footer className="pt-12">
              <p>For {me.academy.name}</p>
              <p className="mt-14 w-56 border-t border-ink pt-2">Authorised signatory</p>
            </footer>
          </article>
        </>
      )}
    </Loaded>
  )
}
export function LetterPage() {
  return <Paper url={`/hr/letters/${useParams().id}/`} back="/hr/letters" name="Letters" />
}
export function MyLetterPage() {
  return <Paper url={`/my-hr/letters/${useParams().id}/`} back="/my-hr/documents?tab=letters" name="My letters" />
}
export const MyLetters = () => <DataList<LetterRow> url="/my-hr/letters/" also={['tab']} columns={columns('/my-hr/letters')} empty="No letters yet." />
