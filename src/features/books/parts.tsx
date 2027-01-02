import { lazy, Suspense, useState } from 'react'
import { saved } from '../../components/toast'
import { Modal } from '../../components/ui'
import { api, messageOf } from '../../lib/api'
import { fileSize } from '../../lib/format'
import type { Material } from '../../lib/types'
import { replaceFile, uploadCover } from '../../lib/upload'
import { FILE_INPUT, PICTURES } from './options'

const BookReader = lazy(() => import('../../components/book/BookReader'))

/** Opens a book in the reader, and anything else in a new tab. */
export function MaterialName({ material: m }: { material: Material }) {
  const [isOpen, setOpen] = useState(false)
  if (m.view !== 'pdf')
    return (
      <a href={m.link} target="_blank" rel="noreferrer" className="link wrap-anywhere">
        {m.title}
      </a>
    )
  return (
    <span className="flex items-center gap-3">
      {m.cover && <img src={m.cover} alt="" loading="lazy" className="h-12 w-9 shrink-0 rounded object-cover shadow-card" />}
      <button type="button" className="link min-w-0 text-left wrap-anywhere" onClick={() => setOpen(true)}>
        {m.title}
      </button>
      {isOpen && (
        <Suspense fallback={null}>
          <BookReader material={m} onClose={() => setOpen(false)} />
        </Suspense>
      )}
    </span>
  )
}

/** Put a new PDF in place of the old one, and change the cover. */
export function BookFiles({ book, onClose }: { book: Material; onClose: () => void }) {
  const [done, setDone] = useState(0)
  const [stopper, setStopper] = useState<AbortController | null>(null)
  const [problem, setProblem] = useState('')

  const run = async (work: (signal: AbortSignal) => Promise<unknown>, message: string) => {
    const control = new AbortController()
    setStopper(control)
    setProblem('')
    setDone(0)
    try {
      await work(control.signal)
      onClose()
      await saved(message)
    } catch (error) {
      if (!control.signal.aborted) setProblem(messageOf(error))
      setStopper(null)
    }
  }
  const choose = (work: (file: File, signal: AbortSignal) => Promise<unknown>, message: string) => (e: { currentTarget: HTMLInputElement }) => {
    const file = e.currentTarget.files?.[0]
    if (file) void run((signal) => work(file, signal), message)
    e.currentTarget.value = ''
  }
  const close = () => {
    if (stopper && !window.confirm('Stop uploading?')) return
    stopper?.abort()
    onClose()
  }

  return (
    <Modal title={`File and cover of ${book.title}`} onClose={close}>
      <div className="space-y-5">
        <p className="text-ink-2">
          {book.file_name}, {fileSize(book.size)}
          {book.page_count > 0 && `, ${book.page_count} pages`}
        </p>
        <label className="block">
          <span className="mb-1 block font-medium">Replace the PDF</span>
          <input type="file" accept=".pdf" disabled={!!stopper} className={FILE_INPUT} onChange={choose((file, signal) => replaceFile(book.id, file, setDone, signal), 'PDF replaced')} />
          <span className="mt-1 block text-xs text-ink-2">Up to 200 MB. Students keep the old one until the new one has arrived, and keep the page they reached.</span>
        </label>
        <label className="block">
          <span className="mb-1 block font-medium">Cover picture</span>
          <input type="file" accept={PICTURES} disabled={!!stopper} className={FILE_INPUT} onChange={choose((file) => uploadCover(book.id, file), 'Cover saved')} />
          <span className="mt-1 block text-xs text-ink-2">PNG, JPG or WebP, up to 5 MB. It is placed before page 1. Without one, page 1 is the cover.</span>
        </label>
        {book.cover && (
          <div className="flex items-center gap-4">
            <img src={book.cover} alt="The cover now" className="h-24 rounded shadow-card" />
            <button type="button" className="font-medium text-bad hover:underline" disabled={!!stopper} onClick={() => void run(() => api.delete(`/materials/${book.id}/cover/`), 'Cover removed')}>
              Remove cover
            </button>
          </div>
        )}
        {stopper && <progress className="h-1.5 w-full accent-violet" aria-label="Uploading" value={done || undefined} />}
        {problem && <p role="alert" className="rounded-lg bg-bad-bg px-3 py-2 text-bad">{problem}</p>}
      </div>
    </Modal>
  )
}
