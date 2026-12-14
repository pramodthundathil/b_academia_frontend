import { useEffect, useState } from 'react'
import { useBlocker } from 'react-router'
import { act, toast } from '../../components/toast'
import { Loaded, Modal, PageHead } from '../../components/ui'
import { api, messageOf } from '../../lib/api'
import { PAGES, picture, save } from '../../lib/certificate'
import { date } from '../../lib/format'
import { useApi } from '../../lib/query'
import { useMe } from '../../lib/session'
import type { CertificateDesign, CertificateImage, CertificateItem, CertificateLayout, TextItem } from '../../lib/types'
import { KINDS, type Kind, Pictures } from './Pictures'
import { ItemSettings, PageSettings } from './Settings'
import { Stage } from './Stage'

const INK = '#17142b'
const GREY = '#5e5a72'

const text = (more: Partial<TextItem>): TextItem => ({ type: 'text', x: 0, y: 0, w: 120, h: 12, text: 'New text', size: 18, font: 'inter', bold: false, italic: false, case: 'none', align: 'center', color: INK, ...more })

/** The academy designs the certificate its students receive. */
export default function DesignPage() {
  const query = useApi<CertificateDesign>('/certificate-design/')
  return <Loaded query={query}>{(design) => <Editor design={design} />}</Loaded>
}

function Editor({ design }: { design: CertificateDesign }) {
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
  const [words] = useState(() => {
    const today = new Date()
    return { student: 'Student name', course: 'Course name', date: date(today.toISOString()), number: `CERT-${today.getFullYear()}-0000000000`, academy: academy.name }
  })

  // Warn before losing work.
  const blocker = useBlocker(({ currentLocation: a, nextLocation: b }) => unsaved && a.pathname !== b.pathname)
  useEffect(() => {
    if (blocker.state !== 'blocked') return
    if (window.confirm('Leave without saving your certificate design?')) blocker.proceed()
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
      await api.put('/certificate-design/', layout)
      setKept(layout)
    }, 'Certificate design saved')
    setBusy(false)
  }
  const sample = () => save({ layout, images: links }, words, 'Sample certificate').catch((error) => toast(messageOf(error), true))

  const item = chosen === null ? undefined : layout.items[chosen]
  return (
    <>
      <PageHead title="Certificate design" note="Every certificate you issue from now on looks like this. Ones already issued stay as they are.">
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
