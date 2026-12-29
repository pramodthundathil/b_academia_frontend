import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { Description } from '../../components/Description'
import { Icon } from '../../components/icons'
import type { Report } from '../../components/Player'
import { Player } from '../../components/Player'
import { toast } from '../../components/toast'
import { Badge, Loaded } from '../../components/ui'
import { api } from '../../lib/api'
import { when } from '../../lib/format'
import { refreshWhere, useApi, useFresh } from '../../lib/query'
import { useMe } from '../../lib/session'
import type { LearnMaterial, LearnSubject, LearnTopicDetail, MyLiveClass, Page, ReadingProgress, ReadingUpdate } from '../../lib/types'
import { FileList } from '../courses/FileList'
import { goalOf } from './goal'
import { useCourse } from './LearnLayout'
import { Step } from './Step'

export default function TopicPage() {
  const { id = '', topicId = '' } = useParams()
  const subject = useCourse().subjects.find((s) => s.lessons.some((l) => l.topics.some((t) => t.id === topicId)))
  if (!subject) return <p className="card text-center">This topic was not found.</p>
  return <TopicView key={topicId} courseId={id} topicId={topicId} subject={subject} />
}

function TopicView({ courseId, topicId, subject }: { courseId: string; topicId: string; subject: LearnSubject }) {
  // How much of the video has been watched, for the bar beside it.
  const [percent, setPercent] = useState(0)
  return (
    <div className="grid items-start gap-x-12 gap-y-10 text-base lg:grid-cols-[minmax(0,1fr)_20rem]">
      <Topic courseId={courseId} topicId={topicId} subject={subject} onPercent={setPercent} />
      <LessonSteps courseId={courseId} topicId={topicId} subject={subject} percent={percent} />
    </div>
  )
}

/** The topics of this lesson, and the lesson they lead to. */
function LessonSteps({ courseId, topicId, subject, percent }: { courseId: string; topicId: string; subject: LearnSubject; percent: number }) {
  const index = subject.lessons.findIndex((l) => l.topics.some((t) => t.id === topicId))
  const lesson = subject.lessons[index]
  const after = subject.lessons[index + 1]
  const row = 'flex items-center gap-3.5 rounded-xl px-4 py-3.5'
  return (
    <aside aria-labelledby="side-title" className="min-w-0">
      <h2 id="side-title" className="text-xl break-words">{lesson.title}</h2>
      <p className="mt-1 mb-4 text-ink-2">
        Lesson {index + 1} of {subject.title}
      </p>
      <div aria-hidden className="flex gap-[5px]">
        {lesson.topics.map((t) => (
          <span key={t.id} className="h-2.5 overflow-hidden rounded-full bg-[#dcd7f5]" style={{ flex: `${t.minutes || 10} 1 0` }}>
            <span className="block h-full bg-link transition-[width]" style={{ width: `${t.state === 'completed' ? 100 : t.id === topicId ? percent : 0}%` }} />
          </span>
        ))}
      </div>
      <p className="mt-2.5 mb-5 font-medium">{goalOf(subject, lesson)}</p>
      <ol>
        {lesson.topics.map((t) => {
          const here = t.id === topicId
          return (
            <li key={t.id}>
              <Link to={`/learn/${courseId}/topics/${t.id}`} aria-current={here ? 'page' : undefined} className={`${row} ${here ? 'bg-lilac' : 'hover:bg-canvas'}`}>
                <span className={`flex size-6 shrink-0 items-center justify-center rounded-full border-2 ${t.state === 'completed' ? 'border-link bg-link text-white' : here ? 'border-link bg-white text-link' : 'border-[#8f8aa8]'}`}>
                  {t.state === 'completed' ? <Icon name="check" className="size-4" /> : here && <Icon name="play" className="size-3" />}
                </span>
                <span className="min-w-0">
                  <span className={`block leading-snug break-words ${here ? 'font-semibold' : 'font-medium'}`}>{t.title}</span>
                  <span className="block text-[15px] text-ink-2">{[t.minutes ? `${t.minutes} min` : '', t.state === 'completed' ? 'Done' : ''].filter(Boolean).join(', ')}</span>
                </span>
              </Link>
            </li>
          )
        })}
        {after && (
          <li className="mt-2 border-t border-line pt-2">
            {after.state === 'locked' ? (
              <div className={`${row} text-ink-2`}>
                <Icon name="lock" className="size-6" />
                <span className="min-w-0">
                  <span className="block leading-snug font-medium break-words">{after.title}</span>
                  <span className="block text-[15px]">Opens after {after.locked_by}</span>
                </span>
              </div>
            ) : (
              after.topics[0] && (
                <Link to={`/learn/${courseId}/topics/${after.topics[0].id}`} className={`${row} hover:bg-canvas`}>
                  <Icon name="next" className="size-6 text-link" />
                  <span className="min-w-0">
                    <span className="block leading-snug font-medium break-words">{after.title}</span>
                    <span className="block text-[15px] text-ink-2">Next lesson</span>
                  </span>
                </Link>
              )
            )}
          </li>
        )}
      </ol>
    </aside>
  )
}

function Topic({ courseId, topicId, subject, onPercent }: { courseId: string; topicId: string; subject: LearnSubject; onPercent: (percent: number) => void }) {
  const path = `/learn/courses/${courseId}/topics/${topicId}/`
  // Never from the cache: where they stopped in a video changes every few seconds.
  const query = useFresh<LearnTopicDetail>(path)
  const index = subject.lessons.findIndex((l) => l.topics.some((t) => t.id === topicId))
  const lesson = subject.lessons[index]

  // Say so when this lesson is finished while they are in it.
  const before = useRef(lesson.state)
  useEffect(() => {
    if (before.current !== 'completed' && lesson.state === 'completed') {
      const after = subject.lessons[index + 1]
      toast(after ? `${lesson.title} is complete. ${after.title} is open.` : `${lesson.title} is complete.`)
    }
    before.current = lesson.state
  }, [lesson, index, subject])

  const topics = subject.lessons.flatMap((l) => l.topics.map((t) => ({ ...t, lesson: l })))
  const at = topics.findIndex((t) => t.id === topicId)
  const previous = topics[at - 1]
  const next = topics[at + 1]
  const to = (t: { id: string }) => `/learn/${courseId}/topics/${t.id}`
  return (
    <article className="min-w-0">
      <Loaded query={query}>{(topic) => <Content courseId={courseId} topic={topic} minutes={topics[at].minutes} goal={goalOf(subject, lesson)} next={next && next.lesson.state !== 'locked' ? { title: next.title, to: to(next) } : undefined} onPercent={onPercent} />}</Loaded>
      <TopicLiveClasses courseId={courseId} topicId={topicId} />
      <nav aria-label="Topics" className="mt-10 grid gap-3 sm:grid-cols-2">
        {previous && <Step to={to(previous)} label="Previous" title={previous.title} />}
        {next?.lesson.state === 'locked' ? (
          <p className="flex items-center gap-3 rounded-card border border-line bg-neutral-bg px-5 py-4 text-ink-2 sm:col-start-2">
            <Icon name="lock" />
            <span className="min-w-0 break-words">
              Complete {next.lesson.locked_by} to open {next.lesson.title}.
            </span>
          </p>
        ) : next ? (
          <Step next to={to(next)} label="Next" title={next.title} />
        ) : (
          <Step next to={`/learn/${courseId}/subjects/${subject.id}`} label="Last topic. Back to" title={subject.title} />
        )}
      </nav>
    </article>
  )
}

function TopicLiveClasses({ courseId, topicId }: { courseId: string; topicId: string }) {
  const { data } = useApi<Page<MyLiveClass>>(`/learn/courses/${courseId}/live-classes/?topic=${topicId}&page_size=20`)
  const items = data?.results.filter((lc) => lc.status !== 'cancelled') ?? []
  if (!items.length) return null
  return (
    <section className="mt-10">
      <h2 className="mb-3 text-xl">Live classes for this topic</h2>
      <ul className="divide-y divide-line border-y border-line">
        {items.map((lc) => (
          <li key={lc.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div className="min-w-0">
              <p className="font-medium break-words">{lc.title}</p>
              <p className="text-xs text-ink-2">
                {when(lc.scheduled_at)} ({lc.duration_minutes} min)
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge value={lc.status} />
              {lc.can_attend && (
                <Link to={`/learn/${courseId}/live/${lc.id}`} className={lc.can_join ? 'btn-main' : 'btn-plain'}>
                  {lc.can_join ? 'Join live class' : lc.recording ? 'Watch recording' : 'Open'}
                </Link>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

type ContentProps = {
  courseId: string
  topic: LearnTopicDetail
  minutes: number
  /** What is left before the next lesson opens. */
  goal: string
  next?: { title: string; to: string }
  onPercent: (percent: number) => void
}

function Content({ courseId, topic, minutes, goal, next, onPercent }: ContentProps) {
  const me = useMe()
  const videos = topic.materials.filter((m) => m.kind === 'recording')
  const files = topic.materials.filter((m) => m.kind !== 'recording')
  const [videoId, setVideoId] = useState('')
  // Where each video was left, for going from one to another and back.
  const [places, setPlaces] = useState<Record<string, number>>({})
  const [done, setDone] = useState(() => new Set(topic.materials.filter((m) => m.progress?.completed).map((m) => m.id)))
  const video = videos.find((m) => m.id === videoId) ?? videos[0]

  // With several videos, no one of them stands for the topic.
  const only = videos.length === 1 ? video : undefined
  const start = only?.progress?.percent ?? 0
  useEffect(() => onPercent(start), [onPercent, start])

  // The course, and the exams that finishing a lesson may have opened. Not this topic: it is being watched.
  const refresh = () => {
    const course = `/learn/courses/${courseId}/`
    return refreshWhere((path) => path === course || path.startsWith(`${course}exams/`) || path.startsWith('/learn/exams/'))
  }
  const finished = (m: LearnMaterial) => {
    if (!done.has(m.id)) setDone(new Set(done).add(m.id))
  }
  const opened = async (m: LearnMaterial) => {
    try {
      const { completed } = await api.post<{ completed: boolean }>(`/learn/materials/${m.id}/opened/`)
      if (completed) finished(m)
      if (!m.progress) await refresh()
    } catch {
      // Reading still works; it is counted the next time it is opened.
    }
  }
  const watched = async (m: LearnMaterial, report: Report, closing: boolean) => {
    setPlaces((old) => ({ ...old, [m.id]: report.position }))
    const { completed, percent } = await api.post<{ completed: boolean; percent: number }>(`/learn/materials/${m.id}/watched/`, report, closing)
    if (only) onPercent(percent)
    if (completed && !done.has(m.id)) {
      finished(m)
      await refresh()
    }
  }
  const read = async (m: LearnMaterial, update: ReadingUpdate) => {
    const progress = await api.post<ReadingProgress>(`/learn/materials/${m.id}/read/`, update)
    if (progress.completed && !done.has(m.id)) {
      finished(m)
      await refresh()
    }
    return progress
  }

  const required = (m: LearnMaterial) => m.is_required && topic.is_required
  const mark = (m: LearnMaterial) =>
    done.has(m.id) ? <span className="text-ok">Done</span> : required(m) && (m.kind === 'recording' ? 'Watch to complete' : m.view === 'pdf' ? 'Read to complete' : 'Open to complete')
  const complete = topic.materials.every((m) => done.has(m.id) || !required(m))
  const status = !topic.is_required || !topic.materials.some(required)
    ? ''
    : complete
      ? `Complete.${next ? ` ${next.title} is next.` : ''}`
      : video && required(video) && !done.has(video.id)
        ? 'Watch to the end to complete this video.'
        : 'Finish everything marked below to complete this topic.'
  // Notes for another video show only beside that one.
  const related = files.filter((m) => video && m.related_video === video.id)
  const general = files.filter((m) => !videos.some((v) => v.id === m.related_video))
  const shown = related.length + general.length
  return (
    <>
      {video && (
        <Player
          key={video.id}
          src={video.link}
          title={video.title}
          start={places[video.id] ?? video.progress?.position}
          seen={video.progress?.ranges}
          watermark={`${me.user.full_name}, ${me.user.email}`}
          size={only && minutes ? `${minutes} min` : undefined}
          instead={shown > 0 && <a href="#materials" className="btn-stage-line">See study materials</a>}
          end={
            <>
              <h2 className="text-xl sm:text-2xl">{done.has(video.id) ? 'Video complete' : 'End of the video'}</h2>
              <p className="mt-1 mb-4 max-w-md text-white/80 sm:mb-6">{!done.has(video.id) && required(video) ? 'Watch any parts you skipped to complete it.' : complete ? goal : 'Now finish the study materials below.'}</p>
              {next && complete && (
                <Link to={next.to} className="btn-stage max-w-full max-sm:min-h-11 max-sm:text-base">
                  <span className="truncate">Next: {next.title}</span>
                </Link>
              )}
            </>
          }
          onStart={() => opened(video)}
          onReport={(report, closing) => watched(video, report, closing)}
        />
      )}
      <h1 className={`text-[25px] leading-tight break-words sm:text-[32px] sm:leading-tight ${video ? 'mt-7' : ''}`}>{topic.title}</h1>
      <Description html text={topic.description} title={topic.title} className="mt-2 max-w-[65ch] text-ink-2" />
      {video?.description && <p className="mt-3 max-w-[65ch] whitespace-pre-line text-ink-2">{video.description}</p>}
      {status && <p aria-live="polite" className="mt-3.5 font-medium text-link-deep">{status}</p>}
      {videos.length > 1 && (
        <ul className="mt-6 divide-y divide-line border-y border-line">
          {videos.map((m) => (
            <li key={m.id}>
              <button type="button" aria-pressed={m.id === video.id} className="flex w-full items-center gap-3 py-3.5 text-left hover:text-link aria-pressed:font-semibold" onClick={() => setVideoId(m.id)}>
                <Icon name="play" className="size-4 text-link" />
                <span className="min-w-0 flex-1 break-words">{m.title}</span>
                <span className="text-[15px] font-normal text-ink-2">{mark(m)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {shown > 0 && (
        <section id="materials" className="mt-10 scroll-mt-6">
          <h2 className="mb-3 text-xl">Study materials</h2>
          {related.length > 0 && general.length > 0 && <h3 className="mt-5 mb-2 text-base text-ink-2">For this video</h3>}
          {related.length > 0 && <FileList roomy materials={related} note={mark} onOpen={opened} onRead={read} />}
          {related.length > 0 && general.length > 0 && <h3 className="mt-5 mb-2 text-base text-ink-2">For this topic</h3>}
          {general.length > 0 && <FileList roomy materials={general} note={mark} onOpen={opened} onRead={read} />}
        </section>
      )}
      {!video && !topic.description && shown === 0 && <p className="mt-5 text-ink-2">Nothing has been added to this topic yet.</p>}
    </>
  )
}
