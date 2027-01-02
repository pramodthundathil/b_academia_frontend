import { useEffect, useState } from 'react'
import { useBlocker } from 'react-router'
import { act, toast } from '../../components/toast'
import { Loaded, Modal, PageHead } from '../../components/ui'
import { api, messageOf } from '../../lib/api'
import { draw, marksWords, PAGES, picture, save, type Words } from '../../lib/certificate'
import { date } from '../../lib/format'
import { useApi } from '../../lib/query'
import { useMe } from '../../lib/session'
import type { CertificateDesign, CertificateImage, CertificateItem, CertificateLayout, PaperKind, PaperMarks, TextItem } from '../../lib/types'
import { KINDS, type Kind, Pictures } from './Pictures'
import { ItemSettings, PageSettings } from './Settings'
import { Stage } from './Stage'

const INK = '#17142b'
const GREY = '#5e5a72'

const text = (more: Partial<TextItem>): TextItem => ({ type: 'text', x: 0, y: 0, w: 120, h: 12, text: 'New text', size: 18, font: 'inter', bold: false, italic: false, case: 'none', align: 'center', color: INK, ...more })

const KIND = {
  certificate: { title: 'Certificate design', many: 'Every certificate', name: 'certificate', number: 'CERT' },
  scorecard: { title: 'Score card design', many: 'Every score card', name: 'score card', number: 'SCORE' },
}
const score = (got: number, of: number, grade: string) => ({ marks: got, out_of: of, percent: (got * 100) / of, grade })
const SAMPLE: PaperMarks = {
  exams: [
    { title: 'First exam', subjects: ['Subject one'], total_marks: 50, status: 'marked', passed: true, score: score(42, 50, 'A') },
    { title: 'Second exam', subjects: ['Subject two'], total_marks: 100, status: 'marked', passed: true, score: score(73, 100, 'B') },
    { title: 'Final exam', subjects: ['Subject one', 'Subject two'], total_marks: 100, status: 'submitted', passed: null, score: null },
  ],
  assignments: [{ title: 'Subject one', score: score(18, 20, 'A+') }],
  totals: { exams: score(115, 150, 'B'), assignments: score(18, 20, 'A+'), all: { ...score(133, 170, 'B'), percent: 78.24 } },
  progress: 85,
}

/** The academy designs the certificate its students receive. */
export default function DesignPage() {
  return <Designer kind="certificate" />
}

/** The same for the score card, which also has marks. */
export function Designer({ kind }: { kind: PaperKind }) {
  const query = useApi<CertificateDesign>(`/certificate-design/?kind=${kind}`)
  return <Loaded query={query}>{(design) => <Editor kind={kind} design={design} />}</Loaded>
}

function Editor({ kind, design }: { kind: PaperKind; design: CertificateDesign }) {
  const about = KIND[kind]
  const { academy } = useMe()
  const [layout, setLayout] = useState(design.layout)
  const [kept, setKept] = useState(design.layout)
  const [links, setLinks] = useState(design.images)
  const [chosen, setChosen] = useState<number | null>(null)
  const [adding, setAdding] = useState<Kind | null>(null)
  const [starting, setStarting] = useState(false)
  const [busy, setBusy] = useState(false)
  const [across, down] = PAGES[layout.page]
  const unsaved = JSON.stringify(layout) !== JSON.stringify(kept)
  const [words] = useState((): Words => {
    const today = new Date()
    return { student: 'Student name', course: 'Course name', date: date(today.toISOString()), number: `${about.number}-${today.getFullYear()}-0000000000`, academy: academy.name, ...(kind === 'scorecard' && marksWords(SAMPLE)) }
  })

  // Warn before losing work.
  const blocker = useBlocker(({ currentLocation: a, nextLocation: b }) => unsaved && a.pathname !== b.pathname)
  useEffect(() => {
    if (blocker.state !== 'blocked') return
    if (window.confirm('Leave without saving your design?')) blocker.proceed()
    else blocker.reset()
  }, [blocker])
  useEffect(() => {
    if (!unsaved) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [unsaved])

  const setItems = (change: (items: CertificateItem[]) => CertificateItem[]) => setLayout((l) => ({ ...l, items: change(l.items) }))
  const change = (index: number, more: Partial<CertificateItem>) => setItems((items) => items.map((item, i) => (i === index ? ({ ...item, ...more } as CertificateItem) : item)))
  const add = (...items: CertificateItem[]) => {
    setItems((old) => [...old, ...items])
    setChosen(layout.items.length)
  }
  const remove = (index: number) => {
    setItems((items) => items.filter((_, i) => i !== index))
    setChosen(null)
  }
  const reorder = (index: number, to: number) => {
    setItems((items) => {
      const rest = items.filter((_, i) => i !== index)
      rest.splice(to, 0, items[index])
      return rest
    })
    setChosen(to)
  }
  const addPicture = async (kind: Kind, image: CertificateImage) => {
    setAdding(null)
    try {
      const { naturalWidth, naturalHeight } = await picture(image.id, image.link)
      setLinks((all) => ({ ...all, [image.id]: image.link }))
      if (kind === 'background') {
        setItems((items) => [{ type: 'image', image: image.id, x: 0, y: 0, w: across, h: down }, ...items])
        setChosen(0)
        return
      }
      // As large as this kind of picture usually is, without changing its shape.
      const most = { logo: 35, signature: 50, seal: 35, picture: 60 }[kind]
      const k = Math.min(most / naturalWidth, (kind === 'signature' ? 18 : most) / naturalHeight)
      const [w, h] = [naturalWidth * k, naturalHeight * k].map((n) => Math.max(1, Math.round(n * 10) / 10))
      const x = Math.round((across - w) / 2)
      const y = Math.round({ logo: 16, signature: down - 46 - h, seal: down - 65, picture: (down - h) / 2 }[kind])
      const item: CertificateItem = { type: 'image', image: image.id, x, y, w, h }
      if (kind !== 'signature') return add(item)
      const left = Math.round((across - 60) / 2)
      add(item, { type: 'shape', x: left, y: y + h + 1, w: 60, h: 0.4, color: GREY }, text({ x: left, y: y + h + 2, w: 60, h: 12, size: 12, text: 'Name\nPosition' }))
    } catch (error) {
      toast(messageOf(error), true)
    }
  }
  const start = (next: CertificateLayout) => {
    setLayout(next)
    setChosen(null)
    setStarting(false)
  }
  const turn = (page: CertificateLayout['page']) => {
    const [w, h] = PAGES[page]
    const [kx, ky] = [w / across, h / down]
    setLayout((l) => ({ ...l, page, items: l.items.map((i) => ({ ...i, x: i.x * kx, y: i.y * ky, w: Math.max(0.2, i.w * kx), h: Math.max(0.2, i.h * ky) })) }))
  }
  const keep = async () => {
    setBusy(true)
    await act(async () => {
      await api.put(`/certificate-design/?kind=${kind}`, layout)
      setKept(layout)
    }, `${about.title} saved`)
    setBusy(false)
  }
  const sample = async () => {
    try {
      await save(await draw({ layout, images: links }, words), `Sample ${about.name}`)
    } catch (error) {
      toast(messageOf(error), true)
    }
  }

  const item = chosen === null ? undefined : layout.items[chosen]
  return (
    <>
      <PageHead title={about.title} note={`${about.many} you issue from now on looks like this. Ones already issued stay as they are.`}>
        <button type="button" className="btn-plain" onClick={sample}>
          Download sample
        </button>
        {unsaved && (
          <button type="button" className="btn-plain" onClick={() => start(kept)}>
            Undo changes
          </button>
        )}
        <button type="button" className="btn-main" disabled={busy || !unsaved} onClick={keep}>
          {busy ? 'Saving…' : unsaved ? 'Save design' : 'Saved'}
        </button>
      </PageHead>
      <div className="mb-4 flex flex-wrap gap-2">
        <button type="button" className="btn-plain" onClick={() => add(text({ x: (across - 120) / 2, y: down / 2 - 6 }))}>
          Add text
        </button>
        {(Object.keys(KINDS) as Kind[]).map((kind) => (
          <button key={kind} type="button" className="btn-plain" onClick={() => setAdding(kind)}>
            Add {KINDS[kind].toLowerCase()}
          </button>
        ))}
        <button type="button" className="btn-plain" onClick={() => add({ type: 'shape', x: (across - 80) / 2, y: down / 2, w: 80, h: 0.6, color: layout.border_color })}>
          Add line
        </button>
        {kind === 'scorecard' && !layout.items.some((i) => i.type === 'table') && (
          <button type="button" className="btn-plain" onClick={() => add({ type: 'table', x: 20, y: down * 0.3, w: across - 40, h: down * 0.45, size: 11, font: 'inter', color: INK, head_color: layout.border_color, columns: ['subject', 'marks', 'out_of', 'percent', 'grade', 'result'] })}>
            Add table of marks
          </button>
        )}
        <button type="button" className="btn-plain sm:ml-auto" onClick={() => setStarting(true)}>
          Ready-made designs
        </button>
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div>
          <Stage layout={layout} links={links} words={words} chosen={chosen} onChoose={setChosen} onChange={change} onRemove={remove} />
          <p className="mt-2 text-xs text-ink-2">Drag anything to move it. Drag its corner to change its size. The arrow keys move it a little.</p>
        </div>
        <section className="card lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto">
          {item && chosen !== null ? (
            <ItemSettings
              key={chosen}
              kind={kind}
              item={item}
              onChange={(more) => change(chosen, more)}
              onRemove={() => remove(chosen)}
              onFront={chosen < layout.items.length - 1 ? () => reorder(chosen, layout.items.length - 1) : undefined}
              onBack={chosen > 0 ? () => reorder(chosen, 0) : undefined}
              onDone={() => setChosen(null)}
            />
          ) : (
            <PageSettings layout={layout} words={words} onChange={(more) => setLayout((l) => ({ ...l, ...more }))} onTurn={turn} />
          )}
        </section>
      </div>
      {adding && <Pictures kind={adding} onChoose={(image) => addPicture(adding, image)} onClose={() => setAdding(null)} />}
      {starting && (
        <Modal title="Ready-made designs" onClose={() => setStarting(false)}>
          <p className="mb-4">Choosing one replaces what is on the page. Nothing is kept until you save.</p>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            {design.starters.map((s) => (
              <button key={s.name} type="button" className="rounded-lg border border-line p-2 hover:bg-canvas" onClick={() => start(s.layout)}>
                <Stage layout={s.layout} links={{}} words={words} />
                <span className="mt-2 block font-medium">{s.name}</span>
              </button>
            ))}
          </div>
        </Modal>
      )}
    </>
  )
}
