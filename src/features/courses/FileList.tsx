import type { ReactNode } from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Icon } from '../../components/icons'
import { Player } from '../../components/Player'
import { fileSize } from '../../lib/format'
import { useFileText } from '../../lib/query'
import type { Material, ReadingProgress, ReadingUpdate } from '../../lib/types'

type Props<T> = {
  materials: T[]
  /** The roomier rows of the learning pages. */
  roomy?: boolean
  /** Shown beside the title, for example whether it must be read. */
  note?: (m: T) => ReactNode
  tools?: (m: T) => ReactNode
  /** Called when someone opens or downloads a file. */
  onOpen?: (m: T) => void
  /** Tracks reading time, bookmarks and completion for a student's PDF. */
  onRead?: (m: T, update: ReadingUpdate) => Promise<ReadingProgress>
}

const ICONS = { recording: 'video', reference: 'file', link: 'link' } as const

/** Recordings, files and links, opened inside the page where possible. */
export function FileList<T extends Material>({ materials, roomy, note, tools, onOpen, onRead }: Props<T>) {
  const [openId, setOpenId] = useState('')
  const action = roomy ? 'btn-soft' : 'link'
  return (
    <ul className={`divide-y divide-line ${roomy ? 'border-y border-line' : ''}`}>
      {materials.map((m) => {
        const open = openId === m.id
        return (
          <li key={m.id} className="py-3">
            <div className={`flex justify-between gap-x-4 gap-y-1 ${roomy ? 'items-center' : 'flex-wrap items-start'}`}>
              <div className="flex min-w-0 gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-lilac text-link">
                  <Icon name={ICONS[m.kind]} />
                </span>
                <div className="min-w-0 break-words">
                  <p className="font-medium">
                    {m.title} {m.size > 0 && <span className="font-normal text-ink-2">{fileSize(m.size)}</span>} {!roomy && note?.(m)}
                  </p>
                  {roomy && <p className="text-[15px] text-ink-2">{note?.(m)}</p>}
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
              <PdfReader
                key={m.id}
                material={m}
                onClose={() => setOpenId('')}
                onRead={onRead ? (update) => onRead(m, update) : undefined}
              />
            ) : (
              open && <Reader material={m} />
            )}
          </li>
        )
      })}
    </ul>
  )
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

function PdfReader({
  material,
  onClose,
  onRead,
}: {
  material: Material
  onClose: () => void
  onRead?: (update: ReadingUpdate) => Promise<ReadingProgress>
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const reader = useRef<HTMLDivElement>(null)
  const onReadRef = useRef(onRead)
  const lastReportedAt = useRef(0)
  const busy = useRef(false)
  const [progress, setProgress] = useState<ReadingProgress>(
    () => material.progress ?? {
      percent: 0,
      position: 0,
      ranges: [],
      completed: false,
      reading_seconds: 0,
      bookmarked: false,
    },
  )
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [fullScreen, setFullScreen] = useState(false)

  useEffect(() => {
    onReadRef.current = onRead
  }, [onRead])

  const persist = useCallback(
    async (update: ReadingUpdate): Promise<void> => {
      const save = onReadRef.current
      if (!save || busy.current) return
      busy.current = true
      setSaving(true)
      setError('')
      try {
        const next = await save(update)
        setProgress(next)
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : 'Could not save your reading progress.')
        throw reason
      } finally {
        busy.current = false
        setSaving(false)
      }
    },
    [],
  )

  useEffect(() => {
    const element = dialog.current
    if (!element) return
    lastReportedAt.current = Date.now()
    element.showModal()
    if (onReadRef.current) void persist({ seconds: 0 }).catch(() => {})
    return () => {
      if (element.open) element.close()
    }
  }, [persist])

  useEffect(() => {
    if (!onReadRef.current) return
    const report = async () => {
      if (document.visibilityState !== 'visible' || busy.current) {
        lastReportedAt.current = Date.now()
        return
      }
      const elapsed = Math.floor((Date.now() - lastReportedAt.current) / 1000)
      if (elapsed < 10) return
      const seconds = Math.min(60, elapsed)
      try {
        await persist({ seconds })
        lastReportedAt.current += seconds * 1000
      } catch {
        // Keep the elapsed time for the next report attempt.
      }
    }
    const timer = window.setInterval(() => void report(), 10_000)
    const resetOnVisibilityChange = () => {
      lastReportedAt.current = Date.now()
    }
    document.addEventListener('visibilitychange', resetOnVisibilityChange)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', resetOnVisibilityChange)
    }
  }, [persist])

  useEffect(() => {
    const updateFullScreen = () => setFullScreen(document.fullscreenElement === reader.current)
    document.addEventListener('fullscreenchange', updateFullScreen)
    return () => document.removeEventListener('fullscreenchange', updateFullScreen)
  }, [])

  const close = async () => {
    if (busy.current) return
    if (onReadRef.current && document.visibilityState === 'visible') {
      const seconds = Math.min(60, Math.floor((Date.now() - lastReportedAt.current) / 1000))
      if (seconds > 0) {
        try {
          await persist({ seconds })
        } catch {
          return
        }
      }
    }
    onClose()
  }
  const address = `${material.link}${material.link.includes('#') ? '&' : '#'}toolbar=0&navpanes=0`
  const minutes = Math.floor(progress.reading_seconds / 60)
  const readTime = minutes ? `${minutes} min read` : `${progress.reading_seconds} sec read`

  return (
    <dialog
      ref={dialog}
      aria-label={`Reading ${material.title}`}
      onCancel={(event) => {
        event.preventDefault()
        void close()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) void close()
      }}
      className="rise h-[min(94vh,68rem)] w-[min(90rem,calc(100vw-2rem))] max-w-none overflow-hidden rounded-card bg-white p-0 text-ink shadow-pop backdrop:bg-ink/60 max-sm:h-[96dvh] max-sm:w-[calc(100vw-1rem)]"
    >
      <div ref={reader} className="flex h-full min-h-0 flex-col bg-white">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <h2 className="break-words text-lg font-semibold">{material.title}</h2>
            {onRead && (
              <p className="text-sm text-ink-2" role="status">
                {progress.completed ? 'Read' : 'Reading tracked'} · {readTime}
                {saving && ' · Saving…'}
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            {onRead && (
              <>
                <button
                  type="button"
                  aria-pressed={progress.bookmarked}
                  disabled={saving}
                  className="btn-plain"
                  onClick={() => void persist({ bookmarked: !progress.bookmarked }).catch(() => {})}
                >
                  <Icon name="bookmark" className="size-4" />
                  {progress.bookmarked ? 'Bookmarked' : 'Bookmark'}
                </button>
                {!progress.completed && (
                  <button
                    type="button"
                    disabled={saving}
                    className="btn-plain"
                    onClick={() => void persist({ complete: true }).catch(() => {})}
                  >
                    Mark as read
                  </button>
                )}
              </>
            )}
            <button
              type="button"
              className="btn-plain"
              onClick={() => {
                if (document.fullscreenElement) {
                  void document.exitFullscreen().catch(() => setError('Could not exit fullscreen.'))
                } else {
                  void reader.current?.requestFullscreen().catch(() => setError('Fullscreen is not available in this browser.'))
                }
              }}
            >
              <Icon name="full" className="size-4" />
              {fullScreen ? 'Exit fullscreen' : 'Fullscreen'}
            </button>
            <button type="button" aria-label="Close reader" className="btn-icon" onClick={() => void close()}>
              <Icon name="close" />
            </button>
          </div>
        </header>
        {error && <p role="alert" className="px-5 py-2 text-sm text-bad">{error}</p>}
        <iframe src={address} title={material.title} className="min-h-0 w-full flex-1 border-0" />
      </div>
    </dialog>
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
