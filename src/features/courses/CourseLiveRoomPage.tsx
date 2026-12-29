import { useCallback, useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router'
import { FormModal } from '../../components/Form'
import { Icon } from '../../components/icons'
import { EndClassModal } from '../../components/liveclass/EndClassModal'
import { LiveClassroom } from '../../components/liveclass/LiveClassroom'
import { Player } from '../../components/Player'
import { RichText } from '../../components/RichText'
import { act, saved, toast } from '../../components/toast'
import { Badge, Crumb, Details, Loaded, PageHead } from '../../components/ui'
import { api, messageOf } from '../../lib/api'
import { when } from '../../lib/format'
import { refreshWhere, useApi } from '../../lib/query'
import { useCan } from '../../lib/session'
import type { LiveClass } from '../../lib/types'
import { uploadLiveRecording, videoLength } from '../../lib/upload'
import { ClassAttendance } from './ClassAttendance'
import { ClassRecordings } from './ClassRecordings'
import { LiveClassForm } from './LiveClassForm'

export default function CourseLiveRoomPage() {
  const { id = '', liveClassId = '' } = useParams()
  const can = useCan()
  const query = useApi<LiveClass>(`/live-classes/${liveClassId}/`)

  const [editing, setEditing] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [ending, setEnding] = useState<{ isRecording: boolean } | null>(null)
  const [uploadProgress, setUploadProgress] = useState<number | null>(null)

  const abortRef = useRef<AbortController | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => () => abortRef.current?.abort(), [])

  const reloadAll = () => refreshWhere((p) => p.startsWith('/live-classes/'))
  const reloadClass = useCallback(() => void refreshWhere((p) => p === `/live-classes/${liveClassId}/`), [liveClassId])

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

  const endClass = async (lc: LiveClass) => {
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
              <button type="button" className="btn-bad" onClick={() => setEnding({ isRecording: false })}>
                End live class
              </button>
            )}
          </PageHead>

          {lc.status === 'live' && can('live.host') && (
            <section className="space-y-4">
              <LiveClassroom path={`/live-classes/${lc.id}`} teacher={{ canRecord: lc.recording_enabled, onRecording: () => void refreshWhere((p) => p.startsWith(`/live-classes/${lc.id}/recordings/`)), onEndClass: (isRecording) => setEnding({ isRecording }) }} onClosed={() => void reloadAll()} />
            </section>
          )}

          {uploadProgress !== null && (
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
                          : 'Press Record in the class to record it on the server, or upload a recording afterwards.'}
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

              <ClassRecordings liveClass={lc} onReady={reloadClass} />

              {can('live.attendance_view') && <ClassAttendance liveClass={lc} />}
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
                    ['Room for', `${lc.room_limit} people, you included${lc.room_limit < lc.max_participants ? ' (the most this server allows now)' : ''}`],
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
              </div>
            </aside>
          </div>

          {editing && <LiveClassForm courseId={id} liveClass={lc} onClose={() => setEditing(false)} />}
          {ending && <EndClassModal isRecording={ending.isRecording} onEnd={() => endClass(lc)} onClose={() => setEnding(null)} />}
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
