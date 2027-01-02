import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { DataList } from '../../components/DataList'
import { Icon } from '../../components/icons'
import { Picker } from '../../components/Picker'
import { saved } from '../../components/toast'
import { Badge, Modal, PageHead } from '../../components/ui'
import { messageOf } from '../../lib/api'
import { courseChoice } from '../../lib/choices'
import { date, fileSize } from '../../lib/format'
import { useNew } from '../../lib/hooks'
import type { LibraryMaterial, Material } from '../../lib/types'
import { uploadCover, uploadFile } from '../../lib/upload'
import { TopicChoice } from '../courses/AddMaterials'
import { MaterialTools } from '../courses/MaterialTools'
import { PLACE, subjectGroup } from '../academics/shared'
import { FILE_INPUT, PICTURES, STATUSES } from './options'
import { MaterialName } from './parts'

/** Every PDF of the academy, in one list. A trainer sees those of their own courses. */
export default function BooksPage() {
  const [isOpen, setOpen] = useNew()
  return (
    <>
      <PageHead title="Books" note="PDFs that students read as a book." />
      <DataList<LibraryMaterial>
        url="/materials/"
        fixed={{ view: 'pdf', group: 'subject' }}
        search="Search books"
        pickers={PLACE}
        kpis={[
          { show: '', label: 'All books', icon: 'book' },
          { show: 'published', label: 'Published', icon: 'check', tone: 'ok' },
          { show: 'draft', label: 'Draft', icon: 'pencil', tone: 'warn' },
          { show: 'archived', label: 'Archived', icon: 'folder' },
        ]}
        filters={[{ name: 'show', label: 'Status', options: STATUSES }]}
        groupBy={(m) => subjectGroup({ id: m.course_id, title: m.course }, m.subject_id ? { id: m.subject_id, title: m.subject } : null, 'Whole course')}
        action={
          <button type="button" className="btn-main" onClick={() => setOpen(true)}>
            <Icon name="upload" /> Upload book
          </button>
        }
        columns={[
          { head: 'Title', sort: 'title', cell: (m) => <MaterialName material={m} /> },
          {
            head: 'Course',
            cell: (m) => (
              <>
                <Link to={`/courses/${m.course_id}`} className="link">{m.course}</Link>
                <p className="text-ink-2">{m.topic || 'Whole course'}</p>
              </>
            ),
          },
          { head: 'Status', cell: (m) => <Badge value={m.status} /> },
          { head: 'Pages', sort: 'pages', cell: (m) => m.page_count || '–' },
          { head: 'Size', sort: 'size', cell: (m) => fileSize(m.size) },
          { head: 'Added', sort: 'added', cell: (m) => date(m.created_at) },
          { head: 'Actions', right: true, cell: (m) => <MaterialTools material={m} /> },
        ]}
        empty="No books yet. Upload a PDF to add the first one."
      />
      {isOpen && <UploadBook onClose={() => setOpen(false)} />}
    </>
  )
}

function UploadBook({ onClose }: { onClose: () => void }) {
  const [course, setCourse] = useState('')
  const [topic, setTopic] = useState('')
  const [file, setFile] = useState<File>()
  const [cover, setCover] = useState<File>()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [status, setStatus] = useState<Material['status']>('published')
  const [done, setDone] = useState(0)
  const [problem, setProblem] = useState('')
  const [isBusy, setBusy] = useState(false)
  const stopper = useRef<AbortController>(null)

  const close = () => {
    if (isBusy && !window.confirm('Stop uploading?')) return
    stopper.current?.abort()
    onClose()
  }
  const upload = async () => {
    if (!course) return setProblem('Choose a course.')
    if (!file) return setProblem('Choose a PDF.')
    const control = (stopper.current = new AbortController())
    setProblem('')
    setBusy(true)
    let message = 'Book added'
    try {
      const id = await uploadFile(file, { course, ...(topic && { topic }), kind: 'reference', title: title.trim() || file.name.replace(/\.pdf$/i, ''), description, status }, setDone, control.signal)
      // The book is there by now, so a problem with its cover must not upload it again.
      if (cover) await uploadCover(id, cover).catch((error) => (message = `Book added, without its cover. ${messageOf(error)}`))
    } catch (error) {
      setBusy(false)
      if (!control.signal.aborted) setProblem(messageOf(error))
      return
    }
    onClose()
    await saved(message)
  }

  return (
    <Modal title="Upload book" onClose={close}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          void upload()
        }}
      >
        <fieldset disabled={isBusy} className="space-y-4">
          <div>
            <label htmlFor="book-course" className="mb-1 block font-medium">Course</label>
            <Picker id="book-course" source="/courses/" option={courseChoice} value={course} disabled={isBusy} onChange={(id) => { setCourse(id); setTopic('') }} />
          </div>
          {course && <TopicChoice key={course} courseId={course} value={topic} onChange={setTopic} disabled={isBusy} />}
          <label className="block">
            <span className="mb-1 block font-medium">PDF</span>
            <input type="file" accept=".pdf" className={FILE_INPUT} onChange={(e) => setFile(e.target.files?.[0])} />
            <span className="mt-1 block text-xs text-ink-2">Up to 200 MB, without a password.</span>
          </label>
          <label className="block">
            <span className="mb-1 block font-medium">Title <span className="font-normal text-ink-2">(optional)</span></span>
            <input className="input" maxLength={200} placeholder="The name of the file, if left empty" value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label className="block">
            <span className="mb-1 block font-medium">Description <span className="font-normal text-ink-2">(optional)</span></span>
            <textarea className="input" rows={3} maxLength={5000} value={description} onChange={(e) => setDescription(e.target.value)} />
          </label>
          <label className="block">
            <span className="mb-1 block font-medium">Cover picture <span className="font-normal text-ink-2">(optional)</span></span>
            <input type="file" accept={PICTURES} className={FILE_INPUT} onChange={(e) => setCover(e.target.files?.[0])} />
            <span className="mt-1 block text-xs text-ink-2">PNG, JPG or WebP, up to 5 MB. Without one, page 1 is the cover.</span>
          </label>
          <label className="block">
            <span className="mb-1 block font-medium">Status</span>
            <select className="input" value={status} onChange={(e) => setStatus(e.target.value as Material['status'])}>
              {STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
            <span className="mt-1 block text-xs text-ink-2">Students see only what is published.</span>
          </label>
        </fieldset>
        {isBusy && <progress className="h-1.5 w-full accent-violet" aria-label="Uploading" value={done} />}
        {problem && <p role="alert" className="rounded-lg bg-bad-bg px-3 py-2 text-bad">{problem}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-plain" onClick={close}>{isBusy ? 'Stop' : 'Cancel'}</button>
          <button className="btn-main" disabled={isBusy}>{isBusy ? `Uploading ${Math.round(done * 100)}%` : 'Upload'}</button>
        </div>
      </form>
    </Modal>
  )
}
