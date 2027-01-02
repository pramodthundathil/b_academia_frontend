import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import type { Field } from '../../components/Form'
import { Form, FormModal } from '../../components/Form'
import { classKind, KindLabel } from '../../components/Kind'
import type { IconName } from '../../components/icons'
import { Icon } from '../../components/icons'
import { act, saved } from '../../components/toast'
import { RichText } from '../../components/RichText'
import { Badge, Empty, Loaded, Tile } from '../../components/ui'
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

const count = (n: number, word: string) => (n ? `${n} ${word}${n === 1 ? '' : 's'}` : `No ${word}s yet`)
const contents = (t: Topic) => [t.recordings && count(t.recordings, 'video'), t.references && count(t.references, 'file')].filter(Boolean).join(', ') || 'Nothing uploaded yet'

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

  // One lesson is open at first. The rest open when asked, or when something inside them is chosen.
  const [open, setOpen] = useState<string[] | null>(null)
  const [shownNode, setShownNode] = useState('')
  const [first] = query.data ?? []
  const place = query.data ? find(query.data, node) : null
  const unfolded = open ?? [first?.id, first?.lessons[0]?.id].filter((id) => id !== undefined)
  if (place && node !== shownNode) {
    setShownNode(node)
    setOpen([...(open ?? []), place.subject.id, ...(place.lesson ? [place.lesson.id] : [])])
  }
  const fold = (id: string) => setOpen(unfolded.includes(id) ? unfolded.filter((o) => o !== id) : [...unfolded, id])

  const row = (level: Level, item: Subject | Lesson | Topic, number: number, note: string) => {
    const active = node === `${level}:${item.id}`
    const isOpen = unfolded.includes(item.id)
    return (
      <div className={`flex items-center rounded-lg ${active ? 'bg-lilac' : 'hover:bg-canvas'}`}>
        {level === 'topic' ? (
          <Icon name="file" className="mx-2 size-4 shrink-0 text-ink-2" />
        ) : (
          <button type="button" aria-expanded={isOpen} aria-label={`${isOpen ? 'Close' : 'Open'} ${item.title}`} className="flex size-9 shrink-0 items-center justify-center text-ink-2 hover:text-link" onClick={() => fold(item.id)}>
            <Icon name="down" className={`size-4 transition ${isOpen ? '' : '-rotate-90'}`} />
          </button>
        )}
        <Link to={nodeLink(courseId, level, item.id)} aria-current={active ? 'true' : undefined} className="flex min-h-11 min-w-0 flex-1 items-center gap-2 py-1.5 pr-2">
          <span className="min-w-0 flex-1">
            {level !== 'topic' && <span className="block text-[11px] text-ink-2">{NAME[level]} {number}</span>}
            <span className={`block break-words ${level === 'topic' ? '' : 'font-medium'}`}>{item.title}</span>
            <span className="block text-xs text-ink-2">{note}</span>
          </span>
          {!item.is_published && <span title="Students cannot see this" className="flex shrink-0 items-center gap-1 rounded-full bg-neutral-bg px-2 py-0.5 text-xs text-neutral"><Icon name="hide" className="size-3.5" /> Hidden</span>}
        </Link>
      </div>
    )
  }
  const add = (level: Level, parent: string) =>
    can(`${level}.create`) && (
      <button type="button" className="link flex min-h-10 items-center gap-1.5 px-2" onClick={() => setAdding({ level, parent })}>
        <Icon name="plus" className="size-4" /> Add {level}
      </button>
    )

  return (
    <Loaded query={query}>
      {(subjects) => {
        return (
          <div className="grid items-start gap-6 lg:grid-cols-[20rem_minmax(0,1fr)]">
            <nav aria-label="Curriculum" className={`card p-3 lg:sticky lg:top-32 lg:max-h-[calc(100vh-9rem)] lg:overflow-y-auto ${place ? 'max-lg:hidden' : ''}`}>
              <h2 className="px-2 pt-1 text-base">Course content</h2>
              <p className="px-2 pb-2 text-xs text-ink-2">{subjects.length ? 'Open any part to change it.' : 'Nothing yet. Start with a subject.'}</p>
              <ul className="space-y-3">
                {subjects.map((s, i) => (
                  <li key={s.id}>
                    {row('subject', s, i + 1, count(s.lessons.length, 'lesson'))}
                    {unfolded.includes(s.id) && (
                      <ul className="unfold ml-4 border-l border-line pl-2">
                        {s.lessons.map((l, j) => (
                          <li key={l.id}>
                            {row('lesson', l, j + 1, count(l.topics.length, 'topic'))}
                            {unfolded.includes(l.id) && (
                              <ul className="unfold ml-4 border-l border-line pl-2">
                                {l.topics.map((t, k) => (
                                  <li key={t.id}>{row('topic', t, k + 1, contents(t))}</li>
                                ))}
                                <li>{add('topic', l.id)}</li>
                              </ul>
                            )}
                          </li>
                        ))}
                        <li>{add('lesson', s.id)}</li>
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
              {can('subject.create') && (
                <button type="button" className={`${subjects.length ? 'btn-plain' : 'btn-main'} mt-3 w-full`} onClick={() => setAdding({ level: 'subject', parent: courseId })}>
                  <Icon name="plus" /> Add subject
                </button>
              )}
            </nav>
            <div className={`min-w-0 ${place ? '' : 'max-lg:hidden'}`}>
              <button type="button" className="link mb-3 inline-flex items-center lg:hidden" onClick={() => choose()}>
                <Icon name="back" className="size-4" /> All course content
              </button>
              {place ? <Editor key={`${place.level}${place.item.id}`} courseId={courseId} place={place} onAdd={(level) => setAdding({ level, parent: place.item.id })} onDeleted={() => choose()} /> : <Guide />}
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

/** Shown until something is chosen: how a course is put together. */
function Guide() {
  const parts: [IconName, string, string][] = [
    ['layers', 'Subject', 'A main part of the course, such as Python basics.'],
    ['book', 'Lesson', 'A step inside a subject, made up of topics.'],
    ['file', 'Topic', 'One page inside a lesson. Videos and files go here.'],
  ]
  return (
    <section className="card">
      <h2 className="text-lg">How a course is built</h2>
      <p className="text-ink-2">Choose any part on the left to open it, or add a new one.</p>
      <ol className="mt-5 space-y-5">
        {parts.map(([icon, name, text]) => (
          <li key={name} className="flex items-center gap-4">
            <Tile icon={icon} />
            <div>
              <h3 className="text-base">{name}</h3>
              <p className="text-ink-2">{text}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}

function Editor({ courseId, place, onAdd, onDeleted }: { courseId: string; place: Place; onAdd: (level: Level) => void; onDeleted: () => void }) {
  const { level, item, index, total, path, subject, lesson } = place
  const can = useCan()
  const [deleting, setDeleting] = useState(false)
  const [editing, setEditing] = useState(false)
  const url = `/${level}s/${item.id}/`
  const canEdit = can(`${level}.update`)
  return (
    <div className="space-y-6">
      <section className="card">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs text-ink-2">{[...path, NAME[level]].join(' / ')}</p>
            <h2 className="text-xl break-words">{item.title}</h2>
            <p className={`mt-1 flex items-center gap-1.5 text-xs font-medium ${item.is_published ? 'text-ok' : 'text-ink-2'}`}>
              <Icon name={item.is_published ? 'eye' : 'hide'} className="size-4" /> {item.is_published ? 'Shown to students' : 'Hidden from students'}
            </p>
          </div>
          <span className="flex flex-wrap items-center gap-2">
            {canEdit && !editing && (
              <button type="button" className="btn-plain" onClick={() => setEditing(true)}>
                <Icon name="pencil" /> Edit {level}
              </button>
            )}
            {canEdit &&
              total > 1 &&
              (['up', 'down'] as const).map((direction) => (
                <button key={direction} type="button" aria-label={`Move ${direction}`} title={`Move ${direction}`} className="btn-plain px-2.5" disabled={direction === 'up' ? index === 0 : index === total - 1} onClick={() => act(() => api.post(`${url}move/`, { direction }), 'Order changed')}>
                  <Icon name="down" className={direction === 'up' ? 'size-5 rotate-180' : 'size-5'} />
                </button>
              ))}
            {can(`${level}.delete`) && (
              <button type="button" className="btn-plain text-bad" onClick={() => setDeleting(true)}>
                Delete
              </button>
            )}
          </span>
        </header>
        <div className="mt-4 border-t border-line pt-4">
          {editing ? (
            <Form
              fields={FIELDS[level]}
              values={item}
              submit="Save"
              onCancel={() => setEditing(false)}
              onSubmit={async (data) => {
                await api.patch(url, data)
                setEditing(false)
                await saved('Saved')
              }}
            />
          ) : item.description ? (
            <RichText html={item.description} />
          ) : (
            <p className="text-ink-2">No description yet.</p>
          )}
        </div>
      </section>
      {level === 'subject' && <Inside courseId={courseId} level="lesson" items={subject.lessons} onAdd={onAdd} />}
      {level === 'lesson' && <Inside courseId={courseId} level="topic" items={lesson!.topics} onAdd={onAdd} />}
      {level === 'topic' && <TopicMaterials courseId={courseId} topic={item} />}
      {(level === 'topic' || level === 'lesson') && (
        <NodeLiveClasses
          courseId={courseId}
          lesson={level === 'lesson' ? (item as Lesson) : lesson!}
          topic={level === 'topic' ? (item as Topic) : undefined}
        />
      )}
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

/** The lessons of a subject, or the topics of a lesson. */
function Inside({ courseId, level, items, onAdd }: { courseId: string; level: 'lesson' | 'topic'; items: (Lesson | Topic)[]; onAdd: (level: Level) => void }) {
  const can = useCan()
  return (
    <section className="card">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg">{NAME[level]}s</h2>
        {can(`${level}.create`) && (
          <button type="button" className="btn-main" onClick={() => onAdd(level)}>
            <Icon name="plus" /> Add {level}
          </button>
        )}
      </header>
      {items.length === 0 ? (
        <p className="mt-2 text-ink-2">{level === 'lesson' ? 'No lessons yet. Add the first one, then put topics in it.' : 'No topics yet. Add the first one, then upload its videos and files.'}</p>
      ) : (
        <ol className="mt-2 divide-y divide-line">
          {items.map((item, n) => (
            <li key={item.id}>
              <Link to={nodeLink(courseId, level, item.id)} className="flex min-h-14 items-center gap-3 rounded-lg px-2 py-2 hover:bg-canvas">
                <span className="w-5 shrink-0 text-center text-ink-2">{n + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium break-words">{item.title}</span>
                  <span className="block text-xs text-ink-2">{[!item.is_published && 'Hidden', 'topics' in item ? count(item.topics.length, 'topic') : contents(item)].filter(Boolean).join(' · ')}</span>
                </span>
                <Icon name="next" className="size-4 shrink-0 text-ink-2" />
              </Link>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

function TopicMaterials({ courseId, topic }: { courseId: string; topic: { id: string; title: string } }) {
  const query = useApi<TopicDetail>(`/topics/${topic.id}/`)
  const can = useCan()
  const [open, setOpen] = useState(false)
  return (
    <section className="card">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg">Videos and files</h2>
        {can('material.upload') && (
          <button type="button" className="btn-main" onClick={() => setOpen(true)}>
            <Icon name="upload" /> Upload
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
