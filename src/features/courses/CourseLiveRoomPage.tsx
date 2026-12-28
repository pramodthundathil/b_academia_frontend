import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router'
import { FormModal } from '../../components/Form'
import { Icon } from '../../components/icons'
import { JitsiRoom } from '../../components/JitsiRoom'
import { LiveClassroom } from '../../components/liveclass/LiveClassroom'
import { Player } from '../../components/Player'
import { RichText } from '../../components/RichText'
import { act, saved, toast } from '../../components/toast'
import { Badge, Crumb, Details, Loaded, PageHead, Panel } from '../../components/ui'
import { api, messageOf } from '../../lib/api'
import { clock, spent, when } from '../../lib/format'
import { refreshWhere, useApi } from '../../lib/query'
import { useCan } from '../../lib/session'
import type { JitsiConfig, LiveAttendanceRow, LiveClass } from '../../lib/types'
import { uploadLiveRecording, videoLength } from '../../lib/upload'
import { LiveClassForm } from './LiveClassForm'

type AttendanceResponse = { results: LiveAttendanceRow[]; count: number }

export default function CourseLiveRoomPage() {
  const { id = '', liveClassId = '' } = useParams()
  const can = useCan()
  const query = useApi<LiveClass>(`/live-classes/${liveClassId}/`)
  const roomQuery = useApi<JitsiConfig>(can('live.host') && query.data?.engine === 'jitsi' ? `/live-classes/${liveClassId}/room/` : null)
  const attendanceQuery = useApi<AttendanceResponse>(can('live.attendance_view') ? `/live-classes/${liveClassId}/attendance/` : null)

  const [editing, setEditing] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [recording, setRecording] = useState(false)
  const [recordSeconds, setRecordSeconds] = useState(0)
  const [uploadProgress, setUploadProgress] = useState<number | null>(null)

  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamsRef = useRef<MediaStream[]>([])
  const chunksRef = useRef<Blob[]>([])
  const startedRecAt = useRef<number>(0)
  const abortRef = useRef<AbortController | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!recording) return
    const timer = setInterval(() => {
      setRecordSeconds(Math.floor((Date.now() - startedRecAt.current) / 1000))
    }, 1000)
    return () => clearInterval(timer)
  }, [recording])

  useEffect(() => {
    return () => {
      recorderRef.current?.stop()
      for (const s of streamsRef.current) s.getTracks().forEach((t) => t.stop())
      abortRef.current?.abort()
    }
  }, [])

  const reloadAll = async () => {
    await refreshWhere((p) => p.startsWith('/live-classes/'))
  }

  const uploadBlobOrFile = async (file: File, lc: LiveClass, durationSeconds: number) => {
    const controller = new AbortController()
    abortRef.current = controller
    setUploadProgress(0)
    try {
      await uploadLiveRecording(
        lc.id,
        file,
        `${lc.title} (Recording)`,
        durationSeconds,
        (fraction) => setUploadProgress(Math.round(fraction * 100)),
        controller.signal,
      )
      setUploadProgress(null)
      await reloadAll()
      await saved('Live class recording saved to the topic')
    } catch (error) {
      setUploadProgress(null)
      if (!controller.signal.aborted) toast(messageOf(error), true)
    }
  }

  const startBrowserRecording = async () => {
    if (!navigator.mediaDevices?.getDisplayMedia) {
      toast('Browser screen recording is unavailable here. Use Upload recording after the session.')
      return
    }
    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true })
      const tracks = [...displayStream.getVideoTracks()]
      const streams: MediaStream[] = [displayStream]

      // Mix tab/system audio + trainer microphone when available.
      let mixedStream: MediaStream | null = null
      try {
        const micStream = await navigator.mediaDevices.getUserMedia({ audio: true })
        streams.push(micStream)
        const ctx = new AudioContext()
        const dest = ctx.createMediaStreamDestination()
        for (const s of [displayStream, micStream]) {
          if (s.getAudioTracks().length > 0) ctx.createMediaStreamSource(s).connect(dest)
        }
        mixedStream = new MediaStream([...tracks, ...dest.stream.getAudioTracks()])
      } catch {
        mixedStream = displayStream
      }

      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
        ? 'video/webm;codecs=vp9,opus'
        : 'video/webm'
      const rec = new MediaRecorder(mixedStream, { mimeType })
      chunksRef.current = []
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data)
      }
      displayStream.getVideoTracks()[0]?.addEventListener('ended', () => {
        if (recorderRef.current?.state === 'recording') recorderRef.current.stop()
      })
      rec.start(1000)
      recorderRef.current = rec
      streamsRef.current = streams
      startedRecAt.current = Date.now()
      setRecordSeconds(0)
      setRecording(true)
      toast('Recording started')
    } catch {
      toast('Screen recording permission was dismissed.')
    }
  }

  const stopAndSaveRecording = (lc: LiveClass): Promise<void> => {
    return new Promise((resolve) => {
      const rec = recorderRef.current
      if (!rec || rec.state === 'inactive') {
        setRecording(false)
        resolve()
        return
      }
      const duration = Math.max(1, Math.round((Date.now() - startedRecAt.current) / 1000))
      rec.onstop = async () => {
        for (const s of streamsRef.current) s.getTracks().forEach((t) => t.stop())
        streamsRef.current = []
        recorderRef.current = null
        setRecording(false)
        const blob = new Blob(chunksRef.current, { type: 'video/webm' })
        chunksRef.current = []
        if (blob.size > 0) {
          const safe = lc.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'live-class'
          const file = new File([blob], `${safe}.webm`, { type: 'video/webm' })
          await uploadBlobOrFile(file, lc, duration)
        }
        resolve()
      }
      rec.stop()
    })
  }

  const endClass = async (lc: LiveClass) => {
    if (recording) {
      await stopAndSaveRecording(lc)
    }
    await act(async () => {
      await api.post(`/live-classes/${lc.id}/end/`)
      await reloadAll()
    }, 'Live class ended')
  }

  const handleManualFile = async (e: React.ChangeEvent<HTMLInputElement>, lc: LiveClass) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const duration = await videoLength(file)
    await uploadBlobOrFile(file, lc, duration)
  }

  return (
    <Loaded query={query}>
      {(lc) => (
        <div className="space-y-6">
          <Crumb to={`/courses/${id}?tab=live`}>Back to live classes</Crumb>
          <PageHead
            title={
              <span className="flex flex-wrap items-center gap-3">
                {lc.title} <Badge value={lc.status} />
              </span>
            }
            note={`${lc.subject_title} · ${lc.lesson_title}${lc.topic_title ? ` · ${lc.topic_title}` : ''} · ${when(lc.scheduled_at)}`}
          >
            {can('live.update') && (lc.status === 'scheduled' || lc.status === 'live') && (
              <button type="button" className="btn-plain" onClick={() => setEditing(true)}>
                Edit
              </button>
            )}
            {can('live.cancel') && lc.status === 'scheduled' && (
              <button type="button" className="btn-plain text-bad" onClick={() => setCancelling(true)}>
                Cancel class
              </button>
            )}
            {can('live.host') && lc.status === 'scheduled' && (
              <button
                type="button"
                className="btn-main"
                onClick={() =>
                  act(async () => {
                    await api.post(`/live-classes/${lc.id}/start/`)
                    await reloadAll()
                  }, 'Live class started — eligible students can now join')
                }
              >
                <Icon name="video" /> Start live class
              </button>
            )}
            {can('live.host') && lc.status === 'live' && (
              <button type="button" className="btn-bad" onClick={() => void endClass(lc)}>
                End live class
              </button>
            )}
          </PageHead>

          {lc.engine === 'native' && lc.status === 'live' && can('live.host') && (
            <LiveClassroom joinPath={`/live-classes/${lc.id}/join/`} onClosed={() => void reloadAll()} />
          )}

          {lc.engine === 'jitsi' && lc.status === 'live' && can('live.host') && (
            <section className="space-y-4">
              <div className="card flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-medium">Session recording</p>
                  <p className="text-xs text-ink-2">
                    Record this live session in your browser and save it straight to the topic for students to replay.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {recording ? (
                    <>
                      <span className="inline-flex items-center gap-2 rounded-full bg-bad-bg px-3 py-1 text-xs font-semibold text-bad">
                        <span className="size-2 animate-pulse rounded-full bg-bad" />
                        REC {clock(recordSeconds)}
                      </span>
                      <button type="button" className="btn-main" onClick={() => void stopAndSaveRecording(lc)}>
                        Stop & save recording
                      </button>
                    </>
                  ) : (
                    <button type="button" className="btn-main" disabled={uploadProgress !== null} onClick={() => void startBrowserRecording()}>
                      <Icon name="video" /> Record session
                    </button>
                  )}
                </div>
              </div>
              {uploadProgress !== null && (
                <div className="card">
                  <p className="text-sm font-medium">Saving recording to system… {uploadProgress}%</p>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-line">
                    <div className="h-full bg-brand transition-all" style={{ width: `${uploadProgress}%` }} />
                  </div>
                </div>
              )}
              {roomQuery.data && <JitsiRoom config={roomQuery.data} />}
            </section>
          )}

          {uploadProgress !== null && lc.status !== 'live' && (
            <div className="card">
              <p className="text-sm font-medium">Saving recording to system… {uploadProgress}%</p>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-line">
                <div className="h-full bg-brand transition-all" style={{ width: `${uploadProgress}%` }} />
              </div>
            </div>
          )}

          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
            <div className="min-w-0 space-y-6">
              {lc.recording ? (
                <section className="card space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-lg">Saved recording</h2>
                    {can('live.host') && lc.status !== 'cancelled' && (
                      <button type="button" className="btn-plain" onClick={() => fileInputRef.current?.click()}>
                        Replace recording
                      </button>
                    )}
                  </div>
                  <Player key={lc.recording.id} src={lc.recording.link} title={lc.recording.title} />
                </section>
              ) : (
                lc.status !== 'cancelled' && (
                  <section className="card flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h2 className="text-lg">Class recording</h2>
                      <p className="text-sm text-ink-2">
                        {lc.status === 'ended'
                          ? 'Upload the session recording to save it to this live class and topic.'
                          : 'Start the live class to record directly, or upload a recording afterwards.'}
                      </p>
                    </div>
                    {can('live.host') && (
                      <button type="button" className="btn-plain" disabled={uploadProgress !== null} onClick={() => fileInputRef.current?.click()}>
                        <Icon name="upload" /> Upload recording
                      </button>
                    )}
                  </section>
                )
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept="video/mp4,video/webm,video/quicktime,.mp4,.m4v,.mov,.webm"
                className="hidden"
                onChange={(e) => void handleManualFile(e, lc)}
              />

              {can('live.attendance_view') && (
                <Panel
                  title={`Attendance report (${attendanceQuery.data?.count ?? 0})`}
                  icon="users"
                  action={
                    <button type="button" className="link text-xs" onClick={() => void attendanceQuery.refetch()}>
                      Refresh
                    </button>
                  }
                >
                  {!attendanceQuery.data?.results.length ? (
                    <p className="px-5 py-6 text-sm text-ink-2">No attendance recorded yet.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="list w-full text-left">
                        <thead className="border-b border-line text-xs text-ink-2">
                          <tr>
                            <th className="px-5 py-3 font-medium">Student</th>
                            <th className="px-5 py-3 font-medium">Status</th>
                            <th className="px-5 py-3 font-medium">Joined</th>
                            <th className="px-5 py-3 font-medium">Left</th>
                            <th className="px-5 py-3 text-right font-medium">Duration</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-line">
                          {attendanceQuery.data.results.map((r) => (
                            <tr key={r.enrollment_id}>
                              <td className="px-5 py-3">
                                <span className="font-medium">{r.student}</span>
                                <span className="block text-xs text-ink-2">{r.student_email}</span>
                              </td>
                              <td data-label="Status" className="px-5 py-3">
                                <Badge value={r.status} />
                              </td>
                              <td data-label="Joined" className="px-5 py-3 text-ink-2">
                                {r.joined_at ? when(r.joined_at) : '–'}
                              </td>
                              <td data-label="Left" className="px-5 py-3 text-ink-2">
                                {r.left_at ? when(r.left_at) : r.joined_at ? 'In session' : '–'}
                              </td>
                              <td data-label="Duration" className="px-5 py-3 text-right tabular-nums">
                                {r.duration_seconds ? spent(r.duration_seconds) : '–'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </Panel>
              )}
            </div>

            <aside className="space-y-6">
              <div className="card space-y-4">
                <h2 className="text-base">Session details</h2>
                <Details
                  items={[
                    ['Subject', lc.subject_title],
                    ['Lesson', lc.lesson_title],
                    ['Topic', lc.topic_title || 'Whole lesson'],
                    ['Scheduled', when(lc.scheduled_at)],
                    ['Duration', `${lc.duration_minutes} min`],
                    ['Host', lc.host_name || '–'],
                    ['Room', lc.room_name],
                  ]}
                />
                {lc.description && (
                  <div className="border-t border-line pt-3">
                    <p className="mb-1 text-xs text-ink-2">Notes</p>
                    <RichText html={lc.description} />
                  </div>
                )}
                {lc.meeting_url && (
                  <a href={lc.meeting_url} target="_blank" rel="noreferrer" className="btn-plain w-full">
                    <Icon name="link" className="size-4" /> Open Jitsi meeting link
                  </a>
                )}
              </div>
            </aside>
          </div>

          {editing && <LiveClassForm courseId={id} liveClass={lc} onClose={() => setEditing(false)} />}
          {cancelling && (
            <FormModal
              title={`Cancel ${lc.title}?`}
              submit="Cancel live class"
              danger
              fields={[]}
              onClose={() => setCancelling(false)}
              onSubmit={async () => {
                await api.post(`/live-classes/${lc.id}/cancel/`)
                setCancelling(false)
                await reloadAll()
                await saved('Live class cancelled and students notified')
              }}
            >
              <p>Eligible students will receive an email and panel notification that this session was cancelled.</p>
            </FormModal>
          )}
        </div>
      )}
    </Loaded>
  )
}
