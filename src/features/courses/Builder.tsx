import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import type { Field } from '../../components/Form'
import { Form, FormModal } from '../../components/Form'
import { classKind, KindLabel } from '../../components/Kind'
import { Icon } from '../../components/icons'
import { act, saved } from '../../components/toast'
import { RichText } from '../../components/RichText'
import { Badge, Empty, Loaded } from '../../components/ui'
import { api } from '../../lib/api'
import { liveMark, when } from '../../lib/format'
import { useApi } from '../../lib/query'
import { useCan } from '../../lib/session'
import type { Lesson, LiveClass, Page, Subject, Topic, TopicDetail } from '../../lib/types'
import { AddMaterials } from './AddMaterials'
import { FileList } from './FileList'
import { LiveClassForm } from './LiveClassForm'
import { MaterialTools } from './MaterialTools'
import { WorkPanel } from './WorkPanel'

type Level = 'subject' | 'lesson' | 'topic'
type Place = { level: Level; item: Subject | Lesson | Topic; index: number; total: number; path: string[]; subject: Subject; lesson?: Lesson }

const PARENT = { subject: 'course', lesson: 'subject', topic: 'lesson' }
const NAME: Record<Level, string> = { subject: 'Subject', lesson: 'Lesson', topic: 'Topic' }
const title: Field = { name: 'title', label: 'Title', required: true }
const description: Field = { name: 'description', label: 'Description', type: 'rich', help: 'Students see this.' }
const shown: Field = { name: 'is_published', label: 'Show to students', type: 'checkbox' }
const FIELDS: Record<Level, Field[]> = {
  subject: [title, description, shown, { name: 'is_sequential', label: 'Open lessons in order', type: 'checkbox', help: 'Each lesson opens when the student completes the one before it.' }],
  lesson: [title, description, shown],
  topic: [title, description, { name: 'duration_minutes', label: 'Length in minutes', type: 'number', min: 0, required: true, help: 'Use 0 to leave it out.' }, shown, { name: 'is_required', label: 'Needed to complete the lesson', type: 'checkbox' }],
}

export const nodeLink = (courseId: string, level: Level, id: string) => `/courses/${courseId}?tab=curriculum&node=${level}:${id}`

function find(subjects: Subject[], node: string): Place | null {
  const [level, id] = node.split(':')
  for (const [i, s] of subjects.entries()) {
    if (level === 'subject' && s.id === id) return { level, item: s, index: i, total: subjects.length, path: [], subject: s }
    for (const [j, l] of s.lessons.entries()) {
      if (level === 'lesson' && l.id === id) return { level, item: l, index: j, total: s.lessons.length, path: [s.title], subject: s, lesson: l }
      for (const [k, t] of l.topics.entries()) {
        if (level === 'topic' && t.id === id) return { level, item: t, index: k, total: l.topics.length, path: [s.title, l.title], subject: s, lesson: l }
      }
    }
  }
  return null
}

/** Build a course: the whole tree on the left, the chosen part on the right. */
export function Builder({ courseId }: { courseId: string }) {
  const query = useApi<Subject[]>(`/courses/${courseId}/curriculum/`)
  const can = useCan()
  const [params, setParams] = useSearchParams()
  const [adding, setAdding] = useState<{ level: Level; parent: string } | null>(null)
  const node = params.get('node') ?? ''
  const choose = (level?: Level, id?: string) => setParams({ tab: 'curriculum', ...(id && { node: `${level}:${id}` }) })

  const row = (level: Level, item: Subject | Lesson | Topic, note = '') => {
    const active = node === `${level}:${item.id}`
    return (
      <Link to={nodeLink(courseId, level, item.id)} aria-current={active ? 'true' : undefined} className={`flex min-h-9 items-center gap-2 rounded-lg px-2 py-1 hover:bg-canvas aria-[current=true]:bg-lilac ${level === 'topic' ? '' : 'font-medium'} ${item.is_published ? '' : 'text-ink-2'}`}>
        <span className="min-w-0 flex-1 break-words">{item.title}</span>
        <span className="text-xs font-normal text-ink-2">{item.is_published ? note : 'Hidden'}</span>
      </Link>
    )
  }
  const add = (level: Level, parent: string) =>
    can(`${level}.create`) && (
      <button type="button" className="link min-h-9 px-2" onClick={() => setAdding({ level, parent })}>
        + Add {level}
      </button>
    )

  return (
    <Loaded query={query}>
      {(subjects) => {
        const place = find(subjects, node)
        return (
          <div className="grid items-start gap-6 lg:grid-cols-[20rem_minmax(0,1fr)]">
            <nav aria-label="Curriculum" className={`card p-3 lg:sticky lg:top-32 lg:max-h-[calc(100vh-9rem)] lg:overflow-y-auto ${place ? 'max-lg:hidden' : ''}`}>
              {subjects.length === 0 && <Empty>Nothing yet. Add a subject, then lessons, then topics.</Empty>}
              <ul className="space-y-3">
                {subjects.map((s) => (
                  <li key={s.id}>
                    {row('subject', s)}
                    <ul className="ml-3 border-l border-line pl-2">
                      {s.lessons.map((l) => (
                        <li key={l.id}>
                          {row('lesson', l)}
                          <ul className="ml-3 border-l border-line pl-2">
                            {l.topics.map((t) => (
                              <li key={t.id}>{row('topic', t, String(t.recordings + t.references || ''))}</li>
                            ))}
                            <li>{add('topic', l.id)}</li>
                          </ul>
                        </li>
                      ))}
                      <li>{add('lesson', s.id)}</li>
                    </ul>
                  </li>
                ))}
              </ul>
              {can('subject.create') && (
                <button type="button" className="btn-plain mt-3 w-full" onClick={() => setAdding({ level: 'subject', parent: courseId })}>
                  Add subject
                </button>
              )}
            </nav>
            <div className={`min-w-0 ${place ? '' : 'max-lg:hidden'}`}>
              <button type="button" className="link mb-3 inline-flex items-center lg:hidden" onClick={() => choose()}>
                <Icon name="back" className="size-4" /> Whole curriculum
              </button>
              {place ? <Editor key={place.item.id} courseId={courseId} place={place} onDeleted={() => choose()} /> : <div className="card"><Empty icon="layers">Choose a subject, lesson or topic on the left to edit it.</Empty></div>}
            </div>
            {adding && (
              <FormModal<{ title: string }>
                title={`Add ${adding.level}`}
                submit="Add"
                fields={[title]}
                onClose={() => setAdding(null)}
                onSubmit={async (data) => {
                  const made = await api.post<{ id: string }>(`/${adding.level}s/`, { ...data, [PARENT[adding.level]]: adding.parent })
                  setAdding(null)
                  await saved(`${NAME[adding.level]} added`)
                  choose(adding.level, made.id)
                }}
              />
            )}
          </div>
        )
      }}
    </Loaded>
  )
}

function Editor({ courseId, place, onDeleted }: { courseId: string; place: Place; onDeleted: () => void }) {
  const { level, item, index, total, path, subject, lesson } = place
  const can = useCan()
  const [deleting, setDeleting] = useState(false)
  const url = `/${level}s/${item.id}/`
  const canEdit = can(`${level}.update`)
  return (
    <div className="space-y-6">
      <section className="card">
        <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs text-ink-2">{[...path, NAME[level]].join(' / ')}</p>
            <h2 className="text-lg break-words">{item.title}</h2>
          </div>
          <span className="flex flex-wrap gap-2">
            {canEdit &&
              (['up', 'down'] as const).map((direction) => (
                <button key={direction} type="button" className="btn-plain" disabled={direction === 'up' ? index === 0 : index === total - 1} onClick={() => act(() => api.post(`${url}move/`, { direction }), 'Order changed')}>
                  Move {direction}
                </button>
              ))}
            {can(`${level}.delete`) && (
              <button type="button" className="btn-plain text-bad" onClick={() => setDeleting(true)}>
                Delete
              </button>
            )}
          </span>
        </header>
        {canEdit ? (
          <Form
            fields={FIELDS[level]}
            values={item}
            submit="Save"
            onSubmit={async (data) => {
              await api.patch(url, data)
              await saved('Saved')
            }}
          />
        ) : (
          item.description ? <RichText html={item.description} /> : <p className="text-ink-2">No description.</p>
        )}
      </section>
      {(level === 'topic' || level === 'lesson') && (
        <NodeLiveClasses
          courseId={courseId}
          lesson={level === 'lesson' ? (item as Lesson) : lesson!}
          topic={level === 'topic' ? (item as Topic) : undefined}
        />
      )}
      {level === 'topic' && <TopicMaterials courseId={courseId} topic={item} />}
      <WorkPanel courseId={courseId} subject={subject} lesson={lesson} />
      {deleting && (
        <FormModal
          title={`Delete ${item.title}?`}
          submit="Delete"
          danger
          fields={[]}
          onClose={() => setDeleting(false)}
          onSubmit={async () => {
            await api.delete(url)
            setDeleting(false)
            onDeleted()
            await saved('Deleted')
          }}
        >
          <p>Everything inside it is deleted too, including uploaded files. This cannot be undone.</p>
        </FormModal>
      )}
    </div>
  )
}

function TopicMaterials({ courseId, topic }: { courseId: string; topic: { id: string; title: string } }) {
  const query = useApi<TopicDetail>(`/topics/${topic.id}/`)
  const can = useCan()
  const [open, setOpen] = useState(false)
  return (
    <section className="card">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg">Videos and materials</h2>
        {can('material.upload') && (
          <button type="button" className="btn-main" onClick={() => setOpen(true)}>
            Upload
          </button>
        )}
      </header>
      <Loaded query={query}>
        {({ materials }) => {
          const videos = materials.filter((m) => m.kind === 'recording')
          const groups = [
            ['Videos', videos],
            ['Study materials', materials.filter((m) => m.kind !== 'recording')],
          ] as const
          if (materials.length === 0) return <Empty>No videos or files in this topic yet.</Empty>
          return groups.map(
            ([name, items]) =>
              items.length > 0 && (
                <div key={name} className="mt-4">
                  <h3 className="text-base">{name}</h3>
                  <FileList
                    materials={items}
                    note={(m) => (
                      <span className="text-xs font-normal text-ink-2">
                        {m.is_required ? 'Required' : 'Optional'}
                        {m.related_video && `, for ${videos.find((v) => v.id === m.related_video)?.title ?? 'a video'}`}
                      </span>
                    )}
                    tools={(m) => <MaterialTools material={m} videos={videos} />}
                  />
                </div>
              ),
          )
        }}
      </Loaded>
      {open && <AddMaterials courseId={courseId} topic={topic} onClose={() => setOpen(false)} />}
    </section>
  )
}

function NodeLiveClasses({ courseId, lesson, topic }: { courseId: string; lesson: Lesson; topic?: Topic }) {
  const can = useCan()
  const filter = topic ? `topic=${topic.id}` : `lesson=${lesson.id}`
  const query = useApi<Page<LiveClass>>(can('live.view') ? `/live-classes/?${filter}&page_size=50` : null)
  const [scheduling, setScheduling] = useState(false)
  if (!can('live.view')) return null
  return (
    <section className="card">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg">Live classes</h2>
          <p className="text-sm text-ink-2">
            {topic
              ? `Live sessions on "${topic.title}". Recordings are saved back to this topic.`
              : `Live sessions for "${lesson.title}". Only students who have unlocked this lesson can attend.`}
          </p>
        </div>
        {can('live.schedule') && (
          <button type="button" className="btn-main" onClick={() => setScheduling(true)}>
            <Icon name="plus" /> Schedule live class
          </button>
        )}
      </header>
      <Loaded query={query}>
        {({ results }) =>
          results.length === 0 ? (
            <p className="mt-4 text-sm text-ink-2">No live classes scheduled here yet.</p>
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {results.map((lc) => (
                <li key={lc.id} className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 ${liveMark(lc.status)}`}>
                  <div className="min-w-0">
                    <KindLabel kind={classKind(lc)} />
                    <Link to={`/courses/${courseId}/live/${lc.id}`} className="link break-words">
                      {lc.title}
                    </Link>
                    <p className="text-xs text-ink-2">
                      {when(lc.scheduled_at)} · {lc.duration_minutes} min
                      {lc.topic_title && !topic ? ` · ${lc.topic_title}` : ''}
                    </p>
                  </div>
                  {classKind(lc) === 'live' && <Badge value={lc.status} />}
                </li>
              ))}
            </ul>
          )
        }
      </Loaded>
      {scheduling && (
        <LiveClassForm
          courseId={courseId}
          defaultLessonId={lesson.id}
          defaultTopicId={topic?.id ?? ''}
          defaultTitle={topic ? `${topic.title} — Live class` : `${lesson.title} — Live class`}
          onClose={() => setScheduling(false)}
        />
      )}
    </section>
  )
}
