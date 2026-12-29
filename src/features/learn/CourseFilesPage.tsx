import { useParams } from 'react-router'
import { Icon } from '../../components/icons'
import { Empty, PageHead, Panel } from '../../components/ui'
import { api } from '../../lib/api'
import { refreshWhere } from '../../lib/query'
import type { Material, ReadingProgress, ReadingUpdate } from '../../lib/types'
import { FileList } from '../courses/FileList'
import { useCourse } from './LearnLayout'

/** Materials across the course, grouped by lesson plus any whole-course files. */
export default function CourseFilesPage() {
  const { id = '' } = useParams()
  const { materials, subjects } = useCourse()

  const byTopic = new Map<string, Material[]>()
  const courseWide: Material[] = []
  for (const m of materials) {
    if (m.kind === 'recording') continue
    if (!m.topic_id) {
      courseWide.push(m)
      continue
    }
    const list = byTopic.get(m.topic_id) ?? []
    list.push(m)
    byTopic.set(m.topic_id, list)
  }

  const refresh = () => {
    const course = `/learn/courses/${id}/`
    return refreshWhere((path) => path === course || path.startsWith(`${course}exams/`) || path.startsWith('/learn/exams/'))
  }
  const opened = async (m: Material) => {
    try {
      const { completed } = await api.post<{ completed: boolean }>(`/learn/materials/${m.id}/opened/`)
      if (completed) await refresh()
    } catch {
      // Viewing still works; completion will be recorded next time it is opened.
    }
  }
  const read = async (m: Material, update: ReadingUpdate, closing = false) => {
    const progress = await api.post<ReadingProgress>(`/learn/materials/${m.id}/read/`, update, closing)
    if (progress.completed) await refresh()
    return progress
  }

  const multiSubject = subjects.length > 1
  const lessonSections = subjects.flatMap((subject) =>
    subject.lessons.flatMap((lesson) => {
      const items = lesson.topics.flatMap((t) => byTopic.get(t.id) ?? [])
      const lockedHasMaterials = lesson.state === 'locked' && lesson.topics.some((t) => t.files > 0)
      if (!items.length && !lockedHasMaterials) return []
      return [
        {
          id: lesson.id,
          title: multiSubject ? `${subject.title} · ${lesson.title}` : lesson.title,
          locked: lesson.state === 'locked',
          lockedBy: lesson.locked_by,
          items,
        },
      ]
    }),
  )

  const hasAny = courseWide.length > 0 || lessonSections.length > 0

  return (
    <>
      <PageHead title="Course files" note="Materials from each lesson and for the whole course." />
      {!hasAny ? (
        <div className="card py-2">
          <Empty>No course files or lesson materials yet.</Empty>
        </div>
      ) : (
        <div className="space-y-4">
          {courseWide.length > 0 && (
            <Panel title="Whole course" icon="folder">
              <div className="px-5 py-2">
                <FileList materials={courseWide} onOpen={opened} onRead={read} />
              </div>
            </Panel>
          )}
          {lessonSections.map((section) => (
            <Panel key={section.id} title={section.title} icon={section.locked ? 'lock' : 'folder'}>
              {section.locked ? (
                <p className="flex items-center gap-2 px-5 py-4 text-sm text-ink-2">
                  <Icon name="lock" className="size-4 shrink-0" />
                  Complete {section.lockedBy} to unlock materials in this lesson.
                </p>
              ) : (
                <div className="px-5 py-2">
                  <FileList
                    materials={section.items}
                    note={(m) => (m.topic ? <span className="ml-1.5 text-xs font-normal text-ink-2">({m.topic})</span> : null)}
                    onOpen={opened}
                    onRead={read}
                  />
                </div>
              )}
            </Panel>
          ))}
        </div>
      )}
    </>
  )
}
