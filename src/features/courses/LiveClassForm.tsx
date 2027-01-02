import { useState } from 'react'
import type { Field } from '../../components/Form'
import { Form } from '../../components/Form'
import { saved } from '../../components/toast'
import { Modal } from '../../components/ui'
import { api } from '../../lib/api'
import { topicChoice } from '../../lib/choices'
import type { LessonRow, LiveClass } from '../../lib/types'

type Props = {
  courseId: string
  liveClass?: LiveClass
  defaultLessonId?: string
  defaultTopicId?: string
  defaultTitle?: string
  onClose: () => void
  onSaved?: (created: LiveClass) => void
}

type Values = {
  lesson: string
  topic: string
  title: string
  scheduled_at: string
  duration_minutes: number
  max_participants: number
  recording_enabled: boolean
  description: string
}

const inSubject = (l: LessonRow) => ({ value: l.id, label: `${l.subject} — ${l.title}` })

/** Schedule or edit a live class on any lesson or topic of the course. */
export function LiveClassForm({
  courseId,
  liveClass,
  defaultLessonId = '',
  defaultTopicId = '',
  defaultTitle = '',
  onClose,
  onSaved,
}: Props) {
  const [defaultTime] = useState(() => {
    const d = new Date(Date.now() + 30 * 60_000)
    d.setSeconds(0, 0)
    return d.toISOString()
  })
  const fields = ({ lesson = liveClass?.lesson ?? defaultLessonId }: Partial<Values>): Field[] => [
    {
      name: 'lesson',
      label: 'Lesson',
      type: 'picker',
      required: true,
      source: `/lessons/?course=${courseId}`,
      option: inSubject,
      shown: liveClass && inSubject({ id: liveClass.lesson, title: liveClass.lesson_title, subject: liveClass.subject_title }).label,
      clears: ['topic'],
    },
    ...(lesson
      ? [{ name: 'topic', label: 'Topic', type: 'picker' as const, source: `/topics/?lesson=${lesson}`, option: topicChoice, shown: liveClass?.topic_title, none: 'The whole lesson' }]
      : []),
    { name: 'title', label: 'Title', required: true },
    { name: 'scheduled_at', label: 'Scheduled date & time', type: 'datetime', required: true },
    { name: 'duration_minutes', label: 'Duration (minutes)', type: 'number', min: 1, required: true },
    { name: 'max_participants', label: 'Most people in the room', type: 'number', min: 2, required: true, help: 'You included, 101 at most. The server may allow fewer.' },
    { name: 'recording_enabled', label: 'The teacher may record this class', type: 'checkbox' },
    { name: 'description', label: 'Agenda / notes', type: 'rich', help: 'Shown to eligible students.' },
  ]

  return (
    <Modal title={liveClass ? `Edit ${liveClass.title}` : 'Schedule live class'} onClose={onClose}>
      <Form<Values>
        fields={fields}
        values={{
          lesson: liveClass?.lesson ?? defaultLessonId,
          topic: liveClass?.topic ?? defaultTopicId,
          title: liveClass?.title ?? defaultTitle,
          scheduled_at: liveClass?.scheduled_at ?? defaultTime,
          duration_minutes: liveClass?.duration_minutes ?? 40,
          max_participants: liveClass?.max_participants ?? 101,
          recording_enabled: liveClass?.recording_enabled ?? true,
          description: liveClass?.description ?? '',
        }}
        submit={liveClass ? 'Save changes' : 'Schedule live class'}
        onCancel={onClose}
        onSubmit={async (data) => {
          const payload = { ...data, course: courseId, topic: data.topic || null }
          const res = liveClass
            ? await api.patch<LiveClass>(`/live-classes/${liveClass.id}/`, payload)
            : await api.post<LiveClass>('/live-classes/', payload)
          onClose()
          await saved(liveClass ? 'Live class updated' : 'Live class scheduled and students notified')
          onSaved?.(res)
        }}
      />
    </Modal>
  )
}
