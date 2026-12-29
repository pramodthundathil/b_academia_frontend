import { useEffect, useRef, useState } from 'react'
import { saved } from '../../components/toast'
import { Modal } from '../../components/ui'
import { api, messageOf } from '../../lib/api'
import { fileSize } from '../../lib/format'
import { useApi } from '../../lib/query'
import type { Subject, Topic } from '../../lib/types'
import { uploadFile, videoLength } from '../../lib/upload'

const VIDEO = '.mp4,.m4v,.mov,.webm'
const REFERENCES =
  '.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.odt,.odp,.ods,.txt,.md,.csv,.zip,.tar,.gz,.png,.jpg,.jpeg,.gif,.webp,.svg,.mp3,.wav,.m4a,' +
  '.py,.js,.jsx,.ts,.tsx,.java,.c,.h,.cpp,.hpp,.cs,.go,.rb,.php,.html,.css,.scss,.json,.xml,.yml,.yaml,.toml,.sql,.sh,.kt,.swift,.dart,.r,.rs,.ipynb,.vue'

type Kind = 'recording' | 'reference'
type Item = { key: string; file: File; kind: Kind; done: number; problem?: string }

type Props = {
  courseId: string
  /** The topic to add to. Leave out to let the person choose. */
  topic?: Pick<Topic, 'id' | 'title'>
  onClose: () => void
}

/** Add class recordings, reference files and a link, all at once. */
export function AddMaterials({ courseId, topic, onClose }: Props) {
  const [items, setItems] = useState<Item[]>([])
  const [topicId, setTopicId] = useState(topic?.id ?? '')
  const [link, setLink] = useState({ url: '', title: '' })
  const [problem, setProblem] = useState('')
  const [stopper, setStopper] = useState<AbortController | null>(null)
  const closing = useRef(false)
  const busy = stopper !== null

  useEffect(() => {
    if (!busy) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [busy])

  // Leaving the screen stops the upload.
  useEffect(() => () => stopper?.abort(), [stopper])

  const add = (kind: Kind, input: HTMLInputElement) => {
    const chosen = [...(input.files ?? [])].map((file) => ({ key: crypto.randomUUID(), file, kind, done: 0 }))
    setItems((old) => [...old, ...chosen])
    input.value = ''
  }
  const change = (key: string, part: Partial<Item>) =>
    setItems((old) => old.map((i) => (i.key === key ? { ...i, ...part } : i)))

  const close = () => {
    if (busy && !window.confirm('Stop uploading?')) return
    closing.current = true
    stopper?.abort()
    onClose()
  }

  const upload = async () => {
    setProblem('')
    if (!items.length && !link.url) return setProblem('Choose a file or add a link first.')
    const control = new AbortController()
    setStopper(control)
    const place = { course: courseId, ...(topicId && { topic: topicId }) }
    let added = 0
    let failed = false
    if (link.url) {
      try {
        await api.post('/materials/', { ...place, ...link, kind: 'link' })
        setLink({ url: '', title: '' })
        added++
      } catch (error) {
        failed = true
        setProblem(messageOf(error) === 'Check the highlighted fields.' ? 'Enter the full link, starting with https://' : messageOf(error))
      }
    }
    for (const item of items) {
      if (control.signal.aborted) break
      change(item.key, { problem: undefined })
      try {
        const length = item.kind === 'recording' ? await videoLength(item.file) : 0
        await uploadFile(item.file, { ...place, kind: item.kind, duration_seconds: length }, (done) => change(item.key, { done }), control.signal)
        setItems((old) => old.filter((i) => i.key !== item.key))
        added++
      } catch (error) {
        failed = true
        if (!control.signal.aborted) change(item.key, { problem: messageOf(error), done: 0 })
      }
    }
    setStopper(null)
    if (!failed && !closing.current) onClose()
    if (added) await saved(added === 1 ? '1 item added' : `${added} items added`)
  }

  return (
    <Modal title={topic ? `Add to ${topic.title}` : 'Add materials'} onClose={close}>
      <div className="space-y-4">
        {!topic && <TopicChoice courseId={courseId} value={topicId} onChange={setTopicId} disabled={busy} />}
        <FileInput label="Class recordings" help="Video: MP4 plays best. WebM and MOV also work. Up to 4 GB each." accept={VIDEO} disabled={busy} onChange={(input) => add('recording', input)} />
        <FileInput label="Reference files" help="PDF, code, ZIP, Word, PowerPoint, Excel, pictures or audio. Up to 200 MB each." accept={REFERENCES} disabled={busy} onChange={(input) => add('reference', input)} />
        <fieldset disabled={busy} className="grid gap-2 sm:grid-cols-2">
          <legend className="mb-1 font-medium">
            Link <span className="font-normal text-ink-2">(optional)</span>
          </legend>
          <input type="url" aria-label="Link address" placeholder="https://" className="input" value={link.url} onChange={(e) => setLink({ ...link, url: e.target.value.trim() })} />
          <input aria-label="Link name" placeholder="Name, for example GitHub code" maxLength={200} className="input" value={link.title} onChange={(e) => setLink({ ...link, title: e.target.value })} />
        </fieldset>
        {items.length > 0 && (
          <ul className="max-h-60 divide-y divide-line overflow-y-auto rounded-lg border border-line">
            {items.map((i) => (
              <li key={i.key} className="px-3 py-2">
                <div className="flex items-center justify-between gap-3">
                  <span className="min-w-0 truncate">{i.file.name}</span>
                  {busy ? (
                    <span className="text-ink-2">{Math.round(i.done * 100)}%</span>
                  ) : (
                    <button type="button" className="text-bad" aria-label={`Remove ${i.file.name}`} onClick={() => setItems(items.filter((x) => x.key !== i.key))}>
                      Remove
                    </button>
                  )}
                </div>
                <p className="text-xs text-ink-2">
                  {i.kind === 'recording' ? 'Class recording' : 'Reference'}, {fileSize(i.file.size)}
                </p>
                {busy && <progress className="h-1.5 w-full accent-violet" aria-label={i.file.name} value={i.done} />}
                {i.problem && <p role="alert" className="text-bad">{i.problem}</p>}
              </li>
            ))}
          </ul>
        )}
        {problem && <p role="alert" className="rounded-lg bg-bad-bg px-3 py-2 text-bad">{problem}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-plain" onClick={close}>
            {busy ? 'Stop' : 'Cancel'}
          </button>
          <button type="button" className="btn-main" disabled={busy} onClick={upload}>
            {busy ? 'Uploading…' : 'Upload'}
          </button>
        </div>
      </div>
    </Modal>
  )
}

function FileInput(props: { label: string; help: string; accept: string; disabled: boolean; onChange: (input: HTMLInputElement) => void }) {
  return (
    <label className="block">
      <span className="mb-1 block font-medium">{props.label}</span>
      <input
        type="file"
        multiple
        accept={props.accept}
        disabled={props.disabled}
        onChange={(e) => props.onChange(e.currentTarget)}
        className="input file:mr-3 file:rounded-md file:border-0 file:bg-lilac file:px-3 file:py-1 file:font-medium file:text-link"
      />
      <span className="mt-1 block text-xs text-ink-2">{props.help}</span>
    </label>
  )
}

export function TopicChoice({ courseId, value, onChange, disabled }: { courseId: string; value: string; onChange: (id: string) => void; disabled: boolean }) {
  const { data } = useApi<Subject[]>(`/courses/${courseId}/curriculum/`)
  return (
    <label className="block">
      <span className="mb-1 block font-medium">Add to</span>
      <select className="input" value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
        <option value="">The whole course</option>
        {data?.map((s) => (
          <optgroup key={s.id} label={s.title}>
            {s.lessons.flatMap((l) =>
              l.topics.map((t) => (
                <option key={t.id} value={t.id}>
                  {l.title}: {t.title}
                </option>
              )),
            )}
          </optgroup>
        ))}
      </select>
    </label>
  )
}
