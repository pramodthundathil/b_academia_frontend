import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { Icon } from '../../components/icons'
import { JitsiRoom } from '../../components/JitsiRoom'
import { LiveClassroom } from '../../components/liveclass/LiveClassroom'
import { Player } from '../../components/Player'
import { RichText } from '../../components/RichText'
import { toast } from '../../components/toast'
import { Badge, Crumb, Details, Loaded, PageHead } from '../../components/ui'
import { api, messageOf } from '../../lib/api'
import { spent, when } from '../../lib/format'
import { useFresh } from '../../lib/query'
import type { JitsiConfig, MyLiveClassDetail } from '../../lib/types'

type JoinResponse = {
  attendance: MyLiveClassDetail['attendance']
  jitsi: JitsiConfig
}

export default function LearnLiveRoomPage() {
  const { id = '', liveClassId = '' } = useParams()
  const query = useFresh<MyLiveClassDetail>(`/learn/live-classes/${liveClassId}/`)
  const lc = query.data

  const refetch = query.refetch
  // Poll while scheduled so the room opens as soon as the trainer starts.
  useEffect(() => {
    if (!lc || lc.is_locked || lc.status !== 'scheduled') return
    const timer = setInterval(() => void refetch(), 15_000)
    return () => clearInterval(timer)
  }, [lc, refetch])

  return (
    <Loaded query={query}>
      {(item) => (
        <div className="space-y-6">
          <Crumb to={`/learn/${id}/live`}>All live classes</Crumb>
          <PageHead
            title={
              <span className="flex flex-wrap items-center gap-3">
                {item.title}
                {item.is_locked ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-neutral-bg px-2.5 py-1 text-xs font-medium text-ink-2">
                    <Icon name="lock" className="size-3.5" /> Closed
                  </span>
                ) : (
                  <Badge value={item.status} />
                )}
              </span>
            }
            note={`${item.subject_title} · ${item.lesson_title}${item.topic_title ? ` · ${item.topic_title}` : ''} · ${when(item.scheduled_at)}`}
          />

          {item.is_locked ? (
            <div className="card space-y-4 py-8 text-center">
              <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-neutral-bg text-ink-2">
                <Icon name="lock" className="size-6" />
              </div>
              <h2 className="text-lg">This live session is closed to you</h2>
              <p className="mx-auto max-w-md text-ink-2">
                {item.lock_reason || 'Complete the previous lessons in this subject to attend this live class.'}
              </p>
              <div>
                <Link to={`/learn/${id}`} className="btn-main">
                  Back to course lessons
                </Link>
              </div>
            </div>
          ) : (
            <UnlockedLiveSession key={item.id} courseId={id} item={item} onReload={() => void query.refetch()} />
          )}
        </div>
      )}
    </Loaded>
  )
}

function UnlockedLiveSession({
  courseId,
  item,
  onReload,
}: {
  courseId: string
  item: MyLiveClassDetail
  onReload: () => void
}) {
  const [joinedJitsi, setJoinedJitsi] = useState<JitsiConfig | null>(null)
  const [joining, setJoining] = useState(false)
  const inRoomRef = useRef(false)

  useEffect(() => {
    if (!joinedJitsi) return
    inRoomRef.current = true
    const heartbeat = setInterval(() => {
      void api.post(`/learn/live-classes/${item.id}/heartbeat/`).catch(() => {})
    }, 30_000)
    const leaveNow = () => {
      if (!inRoomRef.current) return
      inRoomRef.current = false
      void api.post(`/learn/live-classes/${item.id}/leave/`, {}, true).catch(() => {})
    }
    window.addEventListener('pagehide', leaveNow)
    return () => {
      clearInterval(heartbeat)
      window.removeEventListener('pagehide', leaveNow)
      leaveNow()
    }
  }, [joinedJitsi, item.id])

  const joinClass = async () => {
    setJoining(true)
    try {
      const res = await api.post<JoinResponse>(`/learn/live-classes/${item.id}/join/`)
      setJoinedJitsi(res.jitsi)
    } catch (error) {
      toast(messageOf(error), true)
      onReload()
    } finally {
      setJoining(false)
    }
  }

  const leaveClass = async () => {
    inRoomRef.current = false
    setJoinedJitsi(null)
    await api.post(`/learn/live-classes/${item.id}/leave/`, {}, true).catch(() => {})
    onReload()
  }

  return (
    <div className="space-y-6">
      {item.status === 'live' && joinedJitsi && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-card bg-ok-bg px-4 py-3 text-ok">
            <span className="text-sm font-medium">You are in the live session. Attendance is being recorded.</span>
            <button type="button" className="btn-plain" onClick={() => void leaveClass()}>
              Leave class
            </button>
          </div>
          <JitsiRoom config={joinedJitsi} onLeft={() => void leaveClass()} />
        </div>
      )}

      {item.engine === 'native' && item.status === 'live' && (
        <LiveClassroom joinPath={`/learn/live-classes/${item.id}/join/`} onClosed={onReload} />
      )}

      {item.engine === 'jitsi' && item.status === 'live' && !joinedJitsi && (
        <div className="card flex flex-wrap items-center justify-between gap-4 border-ok/40 bg-ok-bg/40">
          <div>
            <h2 className="text-lg">This class is live now</h2>
            <p className="text-sm text-ink-2">Join the session to participate and record your attendance.</p>
          </div>
          <button type="button" className="btn-main" disabled={joining} onClick={() => void joinClass()}>
            <Icon name="video" /> {joining ? 'Joining…' : 'Join live class'}
          </button>
        </div>
      )}

      {item.status === 'scheduled' && (
        <div className="card flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg">Scheduled for {when(item.scheduled_at)}</h2>
            <p className="text-sm text-ink-2">
              This page will open automatically once your trainer starts the live class.
            </p>
          </div>
          <button type="button" className="btn-plain" onClick={onReload}>
            Refresh status
          </button>
        </div>
      )}

      {item.status === 'cancelled' && (
        <div className="card bg-bad-bg/40 text-bad">
          <p className="font-medium">This live class was cancelled.</p>
        </div>
      )}

      {item.recording && (
        <section className="card space-y-3">
          <h2 className="text-lg">Class recording</h2>
          <Player key={item.recording.id} src={item.recording.link} title={item.recording.title} />
        </section>
      )}

      {item.status === 'ended' && !item.recording && (
        <div className="card text-ink-2">
          <p>This live class has ended. The recording has not been saved yet.</p>
        </div>
      )}

      <div className="card space-y-4">
        <h2 className="text-base">Class details</h2>
        <Details
          items={[
            ['Course', item.course_title],
            ['Subject', item.subject_title],
            ['Lesson', item.lesson_title],
            ['Topic', item.topic_title || 'Whole lesson'],
            ['Scheduled time', when(item.scheduled_at)],
            ['Duration', `${item.duration_minutes} min`],
            ['Trainer', item.host_name || '–'],
            [
              'Your attendance',
              item.attendance
                ? `${item.attendance.status.replace('_', ' ')}${item.attendance.duration_seconds ? ` (${spent(item.attendance.duration_seconds)})` : ''}`
                : 'Not joined',
            ],
          ]}
        />
        {item.description && (
          <div className="border-t border-line pt-3">
            <p className="mb-1 text-xs text-ink-2">Notes</p>
            <RichText html={item.description} />
          </div>
        )}
        {item.topic && (
          <div className="pt-1">
            <Link to={`/learn/${courseId}/topics/${item.topic}`} className="link text-sm">
              Open topic materials
            </Link>
          </div>
        )}
      </div>
    </div>
  )
}
