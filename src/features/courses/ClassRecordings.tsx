import { useEffect, useState } from 'react'
import { Player } from '../../components/Player'
import { toast } from '../../components/toast'
import { Badge, Failed, Modal } from '../../components/ui'
import { api, messageOf } from '../../lib/api'
import { clock, when } from '../../lib/format'
import { refreshWhere, useList } from '../../lib/query'
import type { ClassRecording, LiveClass, Page } from '../../lib/types'

const NAMES = { recording: 'Recording now', processing: 'Making the video', ready: 'Ready', failed: 'Failed' }
const TONES = { recording: 'live', processing: 'pending', ready: 'active', failed: 'expired' }

/** What our server recorded of this class, and how far each video is. */
export function ClassRecordings({ liveClass, onReady }: { liveClass: LiveClass; onReady: () => void }) {
  const base = `/live-classes/${liveClass.id}/recordings/`
  const [page, setPage] = useState(1)
  const { data, error, refetch } = useList<Page<ClassRecording>>(page > 1 ? `${base}?page=${page}` : base)
  const [open, setOpen] = useState<{ title: string; link: string } | null>(null)

  const waiting = data?.results.filter((r) => r.status === 'processing').length ?? 0
  const isRunning = !!data?.results.some((r) => r.status === 'recording')
  const every = waiting ? 5000 : isRunning ? 30_000 : 0
  useEffect(() => {
    if (!every) return
    const timer = setInterval(() => void refreshWhere((p) => p.startsWith(base)), every)
    return () => clearInterval(timer)
  }, [every, base])

  const [before, setBefore] = useState(waiting)
  useEffect(() => {
    if (waiting < before) onReady() // the page shows the finished video
    if (waiting !== before) setBefore(waiting)
  }, [waiting, before, onReady])

  if (error) return <Failed error={error} retry={refetch} />
  if (!data?.count) return null

  const watch = async (recording: ClassRecording) => {
    try {
      setOpen(await api.get<{ title: string; link: string }>(`/recordings/${recording.id}/playback/`))
    } catch (problem) {
      toast(messageOf(problem), true)
    }
  }
  return (
    <section aria-label="Recordings" className="card space-y-3">
      <h2 className="text-lg">Recordings made in class</h2>
      <ul className="divide-y divide-line">
        {data.results.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
            <div className="min-w-0">
              <p>
                {when(r.started_at)}
                {r.duration_seconds > 0 && ` · ${clock(r.duration_seconds)}`}
              </p>
              {r.error && <p className="text-sm text-bad">{r.error}</p>}
              {r.status === 'processing' && <p className="text-sm text-ink-2">This can take a while after a long class. You can leave this page.</p>}
              {r.status === 'ready' && !r.material && <p className="text-sm text-ink-2">The video was deleted from the topic.</p>}
            </div>
            <div className="flex items-center gap-3">
              <Badge value={TONES[r.status]}>{NAMES[r.status]}</Badge>
              {r.status === 'ready' && r.material && (
                <button type="button" className="btn-plain" onClick={() => void watch(r)}>
                  Watch
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
      {(data.previous || data.next) && (
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-plain" disabled={!data.previous} onClick={() => setPage(page - 1)}>Previous</button>
          <button type="button" className="btn-plain" disabled={!data.next} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      )}
      {open && (
        <Modal title={open.title} onClose={() => setOpen(null)}>
          <Player src={open.link} title={open.title} />
        </Modal>
      )}
    </section>
  )
}
