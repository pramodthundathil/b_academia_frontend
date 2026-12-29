import type { ReactNode } from 'react'
import { lazy, Suspense, useState } from 'react'
import { KindLabel, KindTile, materialKind } from '../../components/Kind'
import { Player } from '../../components/Player'
import { fileSize } from '../../lib/format'
import { useFileText } from '../../lib/query'
import type { Material, ReadingProgress, ReadingUpdate } from '../../lib/types'

/** Downloaded when the first book is opened. */
const BookReader = lazy(() => import('../../components/book/BookReader'))

type Props<T> = {
  materials: T[]
  /** The roomier rows of the learning pages. */
  roomy?: boolean
  /** Shown beside the title, for example whether it must be read. */
  note?: (m: T) => ReactNode
  tools?: (m: T) => ReactNode
  /** Called when someone opens or downloads a file. */
  onOpen?: (m: T) => void
  /** Keeps a student's page, reading time, bookmark and completion for a PDF. */
  onRead?: (m: T, update: ReadingUpdate, closing?: boolean) => Promise<ReadingProgress>
}

/** Recordings, files and links, opened inside the page where possible. */
export function FileList<T extends Material>({ materials, roomy, note, tools, onOpen, onRead }: Props<T>) {
  const [openId, setOpenId] = useState('')
  const [read, setRead] = useState<Record<string, ReadingProgress>>({}) // since this page was opened
  const action = roomy ? 'btn-soft' : 'link'
  return (
    <ul className={`divide-y divide-line ${roomy ? 'border-y border-line' : ''}`}>
      {materials.map((m) => {
        const open = openId === m.id
        return (
          <li key={m.id} className="py-3">
            <div className={`flex justify-between gap-x-4 gap-y-1 ${roomy ? 'items-center' : 'flex-wrap items-start'}`}>
              <div className="flex min-w-0 gap-3">
                {m.cover ? (
                  <img src={m.cover} alt="" loading="lazy" className="h-12 w-9 shrink-0 rounded object-cover shadow-card" />
                ) : (
                  <KindTile kind={materialKind(m)} />
                )}
                <div className="min-w-0 break-words">
                  <KindLabel kind={materialKind(m)} />
                  <p className="font-medium">
                    {m.title} {m.size > 0 && <span className="font-normal text-ink-2">{fileSize(m.size)}</span>} {!roomy && note?.(m)}
                  </p>
                  {roomy && <p className="text-[15px] text-ink-2">{note?.(m)}</p>}
                  {m.view === 'pdf' && <Place material={m} progress={read[m.id] ?? m.progress} />}
                  {m.description && <p className="whitespace-pre-line text-ink-2">{m.description}</p>}
                </div>
              </div>
              <span className={`flex items-center py-1.5 ${roomy ? 'shrink-0 gap-2 max-sm:flex-col' : 'flex-wrap gap-4'}`}>
                {m.kind === 'link' ? (
                  <a href={m.link} target="_blank" rel="noreferrer" className={action} onClick={() => onOpen?.(m)}>
                    Open link
                  </a>
                ) : (
                  <>
                    {m.view && (
                      <button
                        type="button"
                        className={action}
                        aria-expanded={open}
                        onClick={() => {
                          setOpenId(open ? '' : m.id)
                          if (!open && m.view !== 'pdf') onOpen?.(m)
                        }}
                      >
                        {open ? 'Close' : m.view === 'video' ? 'Watch' : m.view === 'audio' ? 'Listen' : 'Read'}
                      </button>
                    )}
                    {m.kind !== 'recording' && m.view !== 'pdf' && (
                      <a href={`${m.link}?download`} className={action} onClick={() => onOpen?.(m)}>
                        Download
                      </a>
                    )}
                  </>
                )}
                {tools?.(m)}
              </span>
            </div>
            {open && m.view === 'pdf' ? (
              <Suspense fallback={<p role="status" className="mt-2 text-ink-2">Opening the book…</p>}>
                <BookReader
                  material={m}
                  onClose={() => setOpenId('')}
                  onRead={
                    onRead &&
                    (async (update, closing) => {
                      const progress = await onRead(m, update, closing)
                      setRead((old) => ({ ...old, [m.id]: progress }))
                      return progress
                    })
                  }
                />
              </Suspense>
            ) : (
              open && <Reader material={m} />
            )}
          </li>
        )
      })}
    </ul>
  )
}

/** "Page 35 of 100, 35% read", or how long the book is. */
function Place({ material: m, progress }: { material: Material; progress?: ReadingProgress | null }) {
  const total = m.page_count
  if (progress?.position) {
    const page = total ? Math.min(progress.position, total) : progress.position
    return <p className="text-ink-2">Page {page}{total > 0 && ` of ${total}, ${progress.percent}% read`}</p>
  }
  return total > 0 ? <p className="text-ink-2">{total === 1 ? '1 page' : `${total} pages`}</p> : null
}

/** Keeps its first address, so refreshing the page's data never reloads the file. */
function Reader({ material: m }: { material: Material }) {
  const [address] = useState(m.link)
  return (
    <div className="mt-3">
      {m.view === 'video' && <Player src={address} title={m.title} />}
      {m.view === 'image' && <img src={address} alt={m.title} className="max-h-[75vh] max-w-full rounded-lg" />}
      {m.view === 'audio' && <audio controls src={address} className="w-full" />}
      {m.view === 'text' && <TextFile address={address} id={m.id} size={m.size} />}
    </div>
  )
}

const TOO_LONG = 1024 * 1024

function TextFile({ address, id, size }: { address: string; id: string; size: number }) {
  const { data, isPending, error } = useFileText(id, address, size <= TOO_LONG)
  if (size > TOO_LONG) return <p className="text-ink-2">This file is too long to show here. Download it instead.</p>
  if (error) return <p role="alert" className="text-bad">Could not open the file. Reload the page and try again.</p>
  if (isPending) return <p className="text-ink-2">Loading…</p>
  return <pre className="max-h-[75vh] overflow-auto rounded-lg bg-ink p-4 text-[13px] leading-relaxed text-white">{data}</pre>
}
