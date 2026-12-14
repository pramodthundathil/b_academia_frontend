import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { Icon } from '../../components/icons'
import type { Report } from '../../components/Player'
import { Player } from '../../components/Player'
import { StateMark } from '../../components/Progress'
import { RichText } from '../../components/RichText'
import { toast } from '../../components/toast'
import { Badge, Loaded } from '../../components/ui'
import { api } from '../../lib/api'
import { when } from '../../lib/format'
import { refreshWhere, useApi, useFresh } from '../../lib/query'
import { useMe } from '../../lib/session'
import type { LearnMaterial, LearnSubject, LearnTopicDetail, MyLiveClass, Page, ReadingProgress, ReadingUpdate } from '../../lib/types'
import { FileList } from '../courses/FileList'
import { useCourse } from './LearnLayout'
import { SubjectWork } from './SubjectWork'

export default function TopicPage() {
  const { id = '', topicId = '' } = useParams()
  const subject = useCourse().subjects.find((s) => s.lessons.some((l) => l.topics.some((t) => t.id === topicId)))
  if (!subject) return <p className="card text-center">This topic was not found.</p>
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[17rem_minmax(0,1fr)]">
      <Topic key={topicId} courseId={id} topicId={topicId} subject={subject} />
      <Outline courseId={id} topicId={topicId} subject={subject} />
    </div>
  )
}

/** Every lesson of the subject, with the topics of this one. */
function Outline({ courseId, topicId, subject }: { courseId: string; topicId: string; subject: LearnSubject }) {
  return (
    <aside className="card p-3 lg:sticky lg:top-32 lg:order-first lg:max-h-[calc(100vh-9rem)] lg:overflow-y-auto">
      <Link to={`/learn/${courseId}/subjects/${subject.id}`} className="link flex items-center px-2 py-1">
        <Icon name="back" className="size-4" /> {subject.title}
      </Link>
      <ol className="mt-2">
        {subject.lessons.map((l, i) => (
          <li key={l.id}>
            {l.state === 'locked' ? (
              <p className="flex items-center gap-2 px-2 py-2 text-ink-2" title={`Complete ${l.locked_by} first`}>
                <StateMark state="locked" small />
                <span className="min-w-0 break-words">{l.title}</span>
              </p>
            ) : (
              <details open={l.topics.some((t) => t.id === topicId)}>
                <summary className="flex cursor-pointer list-none items-center gap-2 rounded-lg px-2 py-2 font-medium hover:bg-canvas">
                  <StateMark state={l.state} number={i + 1} small />
                  <span className="min-w-0 break-words">{l.title}</span>
                </summary>
                <ul className="mb-2 ml-5 border-l border-line pl-2">
                  {l.topics.map((t) => (
                    <li key={t.id}>
                      <Link to={`/learn/${courseId}/topics/${t.id}`} aria-current={t.id === topicId ? 'page' : undefined} className="flex items-center gap-2 rounded-lg px-2 py-2 hover:bg-canvas aria-[current=page]:bg-lilac aria-[current=page]:font-medium">
                        <span className="min-w-0 flex-1 break-words">{t.title}</span>
                        {t.state === 'completed' && (
                          <>
                            <Icon name="check" className="size-4 text-ok" />
                            <span className="sr-only">Completed</span>
                          </>
                        )}
                      </Link>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </li>
        ))}
      </ol>
    </aside>
  )
}

function Topic({ courseId, topicId, subject }: { courseId: string; topicId: string; subject: LearnSubject }) {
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
      <Loaded query={query}>{(topic) => <Content courseId={courseId} topic={topic} lesson={lesson.title} />}</Loaded>
      <nav aria-label="Topics" className="mt-6 flex flex-wrap justify-between gap-3">
        {previous ? (
          <Link to={to(previous)} className="btn-plain">
            <Icon name="back" className="size-4" /> Previous
          </Link>
        ) : (
          <span />
        )}
        {next?.lesson.state === 'locked' ? (
          <p className="flex items-center gap-2 text-ink-2">
            <Icon name="lock" className="size-4" /> Complete {next.lesson.locked_by} to open {next.lesson.title}.
          </p>
        ) : next ? (
          <Link to={to(next)} className="btn-main">
            Next <Icon name="next" className="size-4" />
          </Link>
        ) : (
          <Link to={`/learn/${courseId}`} className="btn-main">
            All subjects
          </Link>
        )}
      </nav>
      <SubjectWork courseId={courseId} subjectId={subject.id} />
      <TopicLiveClasses courseId={courseId} topicId={topicId} />
    </article>
  )
}

function TopicLiveClasses({ courseId, topicId }: { courseId: string; topicId: string }) {
  const { data } = useApi<Page<MyLiveClass>>(`/learn/courses/${courseId}/live-classes/?topic=${topicId}&page_size=20`)
  const items = data?.results.filter((lc) => lc.status !== 'cancelled') ?? []
  if (!items.length) return null
  return (
    <section className="card mt-6">
      <h2 className="text-lg">Live classes for this topic</h2>
      <ul className="mt-3 divide-y divide-line">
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

function Content({ courseId, topic, lesson }: { courseId: string; topic: LearnTopicDetail; lesson: string }) {
  const me = useMe()
  const videos = topic.materials.filter((m) => m.kind === 'recording')
  const files = topic.materials.filter((m) => m.kind !== 'recording')
  const [videoId, setVideoId] = useState('')
  // Where each video was left, for going from one to another and back.
  const [places, setPlaces] = useState<Record<string, number>>({})
  const [tab, setTab] = useState<'about' | 'files'>('about')
  const [done, setDone] = useState(() => new Set(topic.materials.filter((m) => m.progress?.completed).map((m) => m.id)))
  const video = videos.find((m) => m.id === videoId) ?? videos[0]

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
    const { completed } = await api.post<{ completed: boolean }>(`/learn/materials/${m.id}/watched/`, report, closing)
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

  const mark = (m: LearnMaterial) =>
    done.has(m.id) ? (
      <span className="text-xs font-medium text-ok">Done</span>
    ) : (
      m.is_required && topic.is_required && <span className="text-xs font-medium text-warn">{m.kind === 'recording' ? 'Watch to complete' : m.view === 'pdf' ? 'Read to complete' : 'Open to complete'}</span>
    )
  // Notes for another video show only beside that one.
  const related = files.filter((m) => video && m.related_video === video.id)
  const general = files.filter((m) => !videos.some((v) => v.id === m.related_video))
  const shown = related.length + general.length
  const tabs = [
    ['about', 'Overview'],
    ['files', `Materials (${shown})`],
  ] as const
  const toOpen = topic.is_required ? [...related, ...general].filter((m) => m.is_required && !done.has(m.id)).length : 0
  // With no video, the files are the lesson.
  const showFiles = !video || tab === 'files'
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
          onStart={() => opened(video)}
          onReport={(report, closing) => watched(video, report, closing)}
        />
      )}
      <p className={`text-ink-2 ${video ? 'mt-4' : ''}`}>{lesson}</p>
      <h1 className="text-2xl break-words">{topic.title}</h1>
      {videos.length > 1 && (
        <ul className="card mt-4 divide-y divide-line p-0">
          {videos.map((m) => (
            <li key={m.id}>
              <button type="button" aria-pressed={m.id === video.id} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-canvas aria-pressed:font-semibold" onClick={() => setVideoId(m.id)}>
                <Icon name="play" className="size-4 text-link" />
                <span className="min-w-0 flex-1 break-words">{m.title}</span>
                {mark(m)}
              </button>
            </li>
          ))}
        </ul>
      )}
      {video && (
        <div role="tablist" aria-label="About this topic" className="pills mt-4 w-fit">
          {tabs.map(([key, name]) => (
            <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)} className={`min-h-9 rounded-lg px-4 font-medium transition ${tab === key ? 'bg-brand-soft' : 'text-ink-2 hover:text-ink'}`}>
              {name}
            </button>
          ))}
        </div>
      )}
      {(!video || tab === 'about') && (
        <div className="card mt-4 space-y-3">
          <RichText html={topic.description} />
          {video && (
            <p>
              <span className="font-medium">{video.title}</span> {mark(video)}
              {video.description && <span className="block whitespace-pre-line text-ink-2">{video.description}</span>}
            </p>
          )}
          {video && toOpen > 0 && (
            <p>
              To complete this topic, also open {toOpen === 1 ? 'the required file' : `${toOpen} required files`} in{' '}
              <button type="button" className="link" onClick={() => setTab('files')}>
                Materials
              </button>
              .
            </p>
          )}
        </div>
      )}
      {showFiles && (
        <div className="card mt-4 space-y-5">
          {related.length > 0 && (
            <section>
              <h2 className="text-base">For this video</h2>
              <FileList materials={related} note={mark} onOpen={opened} onRead={read} />
            </section>
          )}
          {general.length > 0 && (
            <section>
              {related.length > 0 && <h2 className="text-base">For this topic</h2>}
              <FileList materials={general} note={mark} onOpen={opened} onRead={read} />
            </section>
          )}
          {shown === 0 && <p className="text-ink-2">{video ? 'No materials for this topic.' : 'Nothing has been added to this topic yet.'}</p>}
        </div>
      )}
    </>
  )
}
