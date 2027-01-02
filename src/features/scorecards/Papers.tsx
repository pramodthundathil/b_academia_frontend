import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'
import { FormModal } from '../../components/Form'
import { saved, toast } from '../../components/toast'
import { Modal } from '../../components/ui'
import { api, messageOf } from '../../lib/api'
import { openPaper, print, save } from '../../lib/certificate'
import { date } from '../../lib/format'
import { useCan } from '../../lib/session'
import type { PaperKind, PaperState, ScoreCard } from '../../lib/types'

const KINDS: PaperKind[] = ['scorecard', 'certificate']
const TITLE = { certificate: 'Certificate', scorecard: 'Printed score card' }
const NAME = { certificate: 'certificate', scorecard: 'score card' }

type Props = { card: ScoreCard; /** The address of the score card on the server. */ base: string }
const offered = (c: ScoreCard, kind: PaperKind) => kind === 'scorecard' || c.certificate_enabled

function Paper({ kind, note, children }: { kind: PaperKind; note: ReactNode; children?: ReactNode }) {
  return (
    <section aria-label={TITLE[kind]} className="card flex flex-wrap items-center justify-between gap-4">
      <div className="min-w-0 flex-1 basis-60">
        <h2 className="text-lg">{TITLE[kind]}</h2>
        <div className="space-y-1 break-words text-ink-2">{note}</div>
      </div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </section>
  )
}

const Held = ({ held }: { held: NonNullable<PaperState['held']> }) => (
  <p>
    {held.number}, issued on {date(held.issued_at)}
  </p>
)

/** For the student: ask the academy for each, and open it once it is issued. */
export function MyPapers({ card: c, base }: Props) {
  const [asking, setAsking] = useState<PaperKind | null>(null)
  return (
    <>
      {KINDS.map((kind) => {
        const { held, request } = c.papers[kind]
        const waiting = request?.status === 'requested'
        // Marks change after a score card is issued, so a newer one can be asked for.
        const mayAsk = offered(c, kind) && !waiting && (!held || kind === 'scorecard')
        return (
          <Paper
            key={kind}
            kind={kind}
            note={
              <>
                {held && <Held held={held} />}
                {waiting && <p>You asked for {held ? 'a newer one' : 'this'} on {date(request.created_at)}. You will be told when your academy answers.</p>}
                {request?.status === 'declined' && <p className="text-bad">Your academy did not approve your request: {request.reply}</p>}
                {!held && !request && <p>{!offered(c, kind) ? 'This course does not give a certificate.' : 'Ask your academy for it. You can view and print it here once it is issued.'}</p>}
              </>
            }
          >
            {held && <ViewPaper kind={kind} base={base} />}
            {mayAsk && (
              <button type="button" className={held ? 'btn-plain' : 'btn-main'} onClick={() => setAsking(kind)}>
                {held ? 'Request a newer one' : request ? 'Ask again' : `Request ${NAME[kind]}`}
              </button>
            )}
          </Paper>
        )
      })}
      {asking && (
        <FormModal
          title={`Request ${NAME[asking]}`}
          submit="Send request"
          fields={[{ name: 'note', label: 'Note for your academy', type: 'textarea', help: 'For example, what you need it for.' }]}
          onClose={() => setAsking(null)}
          onSubmit={async (data) => {
            await api.post(`${base}request/`, { ...data, kind: asking })
            setAsking(null)
            await saved('Request sent to your academy')
          }}
        >
          <p>
            Your academy will be told that you need a {NAME[asking]} for {c.course}.
          </p>
        </FormModal>
      )}
    </>
  )
}

type Doing = { what: 'issue' | 'approve' | 'decline' | 'revoke'; kind: PaperKind }

/** For the academy: answer requests, issue and take back. */
export function StaffPapers({ card: c, base }: Props) {
  const can = useCan()
  const [doing, setDoing] = useState<Doing | null>(null)
  const issuer = can('certificate.issue')
  return (
    <>
      {KINDS.map((kind) => {
        const { held, request } = c.papers[kind]
        const asked = request?.status === 'requested' ? request : null
        const start = (what: Doing['what']) => () => setDoing({ what, kind })
        return (
          <Paper
            key={kind}
            kind={kind}
            note={
              <>
                {held && <Held held={held} />}
                {asked && (
                  <p className="text-warn">
                    {c.student} asked for {held ? 'a newer one' : 'this'} on {date(asked.created_at)}.{asked.note && ` Note: ${asked.note}`}
                  </p>
                )}
                {!asked && request && <p>Request declined: {request.reply}</p>}
                {!held && !asked && <p>{offered(c, kind) ? 'Not issued yet. The student cannot print it.' : 'This course does not give a certificate.'}</p>}
              </>
            }
          >
            {held && can('certificate.view') && <ViewPaper kind={kind} base={base} />}
            {asked && issuer && (
              <>
                <button type="button" className="btn-plain" onClick={start('decline')}>
                  Decline
                </button>
                {offered(c, kind) && (
                  <button type="button" className="btn-main" onClick={start('approve')}>
                    Approve and issue
                  </button>
                )}
              </>
            )}
            {!asked && issuer && offered(c, kind) && (!held || kind === 'scorecard') && (
              <button type="button" className={held ? 'btn-plain' : 'btn-main'} onClick={start('issue')}>
                {held ? 'Issue a newer one' : `Issue ${NAME[kind]}`}
              </button>
            )}
            {held && can('certificate.revoke') && (
              <button type="button" className="btn-plain" onClick={start('revoke')}>
                Take back
              </button>
            )}
          </Paper>
        )
      })}
      {doing && <Confirm card={c} base={base} doing={doing} onClose={() => setDoing(null)} />}
    </>
  )
}

function Confirm({ card: c, base, doing: { what, kind }, onClose }: Props & { doing: Doing; onClose: () => void }) {
  const name = NAME[kind]
  const Name = kind === 'certificate' ? 'Certificate' : 'Score card'
  const request = c.papers[kind].request
  const answer = (approve: boolean) => (data: object) => api.post(`/paper-requests/${request!.id}/decide/`, { ...data, approve })
  const gives = (
    <>
      <p>
        {c.student} is told, and can view and print the {name} for {c.course} straight away.
      </p>
      {kind === 'scorecard' && <p className="mt-2">It shows the marks as they are today{c.papers.scorecard.held ? ', and replaces the one issued before' : ''}.</p>}
      <Unfinished card={c} kind={kind} />
    </>
  )
  const steps = {
    issue: { title: `Issue ${name}?`, submit: `Issue ${name}`, fields: [], done: `${Name} issued`, send: () => api.post(`${base}issue/`, { kind }), about: gives },
    approve: { title: `Approve and issue ${name}?`, submit: 'Approve and issue', fields: [{ name: 'reply', label: 'Note for the student' }], done: `${Name} issued`, send: answer(true), about: gives },
    decline: { title: 'Decline this request?', submit: 'Decline', fields: [{ name: 'reply', label: 'Reason', required: true, help: 'The student sees this.' }], done: 'Request declined', send: answer(false), about: <p>{c.student} is told, and can ask again later.</p> },
    revoke: { title: `Take back this ${name}?`, submit: 'Take back', fields: [{ name: 'reason', label: 'Reason', required: true, help: 'Kept in the academy’s records.' }], done: `${Name} taken back`, send: (data: object) => api.post(`${base}revoke/`, { ...data, kind }), about: <p>{c.student} can no longer open or print it here. You can issue a new one later.</p> },
  }
  const step = steps[what]
  return (
    <FormModal
      title={step.title}
      submit={step.submit}
      danger={what === 'decline' || what === 'revoke'}
      fields={step.fields}
      onClose={onClose}
      onSubmit={async (data) => {
        await step.send(data)
        onClose()
        await saved(step.done)
      }}
    >
      {step.about}
    </FormModal>
  )
}

/** What the student has not done, so nothing is issued by accident. */
function Unfinished({ card: c, kind }: { card: ScoreCard; kind: PaperKind }) {
  const left = c.exams.filter((e) => !e.result?.passed).length
  const notes = [
    ...(kind === 'scorecard' && !c.totals.all ? ['nothing is marked yet'] : []),
    ...(c.done < c.total ? [`${c.percent}% of the course is complete`] : []),
    ...(left ? [`${left} of ${c.exams.length} exams not passed`] : []),
  ]
  if (notes.length === 0) return null
  return <p className="mt-3 rounded-lg bg-warn-bg px-4 py-3 text-warn">Please check: {notes.join(', ')}.</p>
}

type Opened = Awaited<ReturnType<typeof openPaper>>

/** Show the page as it prints, then print it or keep a PDF. */
function ViewPaper({ kind, base }: { kind: PaperKind; base: string }) {
  const [busy, setBusy] = useState(false)
  const [paper, setPaper] = useState<Opened | null>(null)
  const open = async () => {
    setBusy(true)
    try {
      setPaper(await openPaper(`${base}certificate/?kind=${kind}`))
    } catch (error) {
      toast(messageOf(error), true)
    } finally {
      setBusy(false)
    }
  }
  const run = (work: (paper: Opened) => Promise<void>) => () => void work(paper!).catch((error) => toast(messageOf(error), true))
  return (
    <>
      <button type="button" className="btn-main" disabled={busy} onClick={open}>
        {busy ? 'Opening…' : 'View and print'}
      </button>
      {paper && (
        <Modal title={`${TITLE[kind]} ${paper.name}`} onClose={() => setPaper(null)}>
          <div className="mb-4 flex flex-wrap gap-2">
            <button type="button" className="btn-main" onClick={run(print)}>
              Print
            </button>
            <button type="button" className="btn-plain" onClick={run((p) => save(p, p.name))}>
              Download PDF
            </button>
          </div>
          <Pages pages={paper.pages} />
        </Modal>
      )}
    </>
  )
}

function Pages({ pages }: { pages: Blob[] }) {
  const [links, setLinks] = useState<string[]>([])
  useEffect(() => {
    const made = pages.map((page) => URL.createObjectURL(page))
    setLinks(made)
    return () => made.forEach((link) => URL.revokeObjectURL(link))
  }, [pages])
  return (
    <div className="space-y-4">
      {links.map((link, n) => (
        <img key={link} src={link} alt={`Page ${n + 1} of ${links.length}`} className="w-full border border-line" />
      ))}
    </div>
  )
}
