import { useState } from 'react'
import type { Field } from '../../components/Form'
import { Form } from '../../components/Form'
import { saved } from '../../components/toast'
import { Loaded, Modal } from '../../components/ui'
import { api } from '../../lib/api'
import { useApi } from '../../lib/query'
import type { LiveClass, LiveEngine, Subject } from '../../lib/types'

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
  description: string
  meeting_url: string
  engine: LiveEngine
}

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
  const curriculum = useApi<Subject[]>(`/courses/${courseId}/curriculum/`)
  const [pickedLesson, setPickedLesson] = useState(liveClass?.lesson ?? defaultLessonId)

  const [defaultTime] = useState(() => {
    const d = new Date(Date.now() + 30 * 60_000)
    d.setSeconds(0, 0)
    return d.toISOString()
  })

  return (
    <Modal title={liveClass ? `Edit ${liveClass.title}` : 'Schedule live class'} onClose={onClose}>
      <Loaded query={curriculum}>
        {(subjects) => {
          const allLessons = subjects.flatMap((s) =>
            s.lessons.map((l) => ({
              id: l.id,
              label: `${s.title} — ${l.title}`,
              topics: l.topics,
            })),
          )
          const activeLessonId = pickedLesson || allLessons[0]?.id || ''
          const activeLesson = allLessons.find((l) => l.id === activeLessonId) ?? allLessons[0]
          const topicOptions = (activeLesson?.topics ?? []).map((t) => ({ value: t.id, label: t.title }))

          const fields: Field[] = [
            {
              name: 'lesson',
              label: 'Lesson',
              type: 'select',
              required: true,
              options: allLessons.map((l) => ({ value: l.id, label: l.label })),
            },
            ...(topicOptions.length > 0
              ? [
                  {
                    name: 'topic',
                    label: 'Topic',
                    type: 'select' as const,
                    options: topicOptions,
                    help: 'Optional — leave empty to cover the whole lesson.',
                  },
                ]
              : []),
            { name: 'title', label: 'Title', required: true },
            { name: 'scheduled_at', label: 'Scheduled date & time', type: 'datetime', required: true },
            { name: 'duration_minutes', label: 'Duration (minutes)', type: 'number', min: 1, required: true },
            { name: 'description', label: 'Agenda / notes', type: 'rich', help: 'Shown to eligible students.' },
            ...(liveClass?.engine === 'native'
              ? []
              : [
                  {
                    name: 'meeting_url' as const,
                    label: 'Custom meeting link',
                    help: 'Leave empty to automatically create a secure Jitsi Meet room.',
                  },
                ]),
            // Only while developing, until Academia's own rooms are ready for real classes.
            ...(import.meta.env.DEV && !liveClass
              ? [
                  {
                    name: 'engine' as const,
                    label: 'Room',
                    type: 'select' as const,
                    required: true,
                    options: [
                      { value: 'jitsi', label: 'Jitsi Meet' },
                      { value: 'native', label: 'Academia (test, up to 6 people)' },
                    ],
                  },
                ]
              : []),
          ]

          return (
            <Form<Values>
              fields={fields}
              values={{
                lesson: liveClass?.lesson ?? (defaultLessonId || allLessons[0]?.id || ''),
                topic: liveClass?.topic ?? defaultTopicId,
                title: liveClass?.title ?? defaultTitle,
                scheduled_at: liveClass?.scheduled_at ?? defaultTime,
                duration_minutes: liveClass?.duration_minutes ?? 60,
                description: liveClass?.description ?? '',
                engine: liveClass?.engine ?? 'jitsi',
                meeting_url: liveClass && !liveClass.meeting_url.endsWith(`/${liveClass.room_name}`) ? liveClass.meeting_url : '',
              }}
              submit={liveClass ? 'Save changes' : 'Schedule live class'}
              onValues={(v) => {
                if (v.lesson && v.lesson !== pickedLesson) setPickedLesson(v.lesson)
              }}
              onCancel={onClose}
              onSubmit={async (data) => {
                const payload = {
                  ...data,
                  course: courseId,
                  topic: data.topic || null,
                }
                const res = liveClass
                  ? await api.patch<LiveClass>(`/live-classes/${liveClass.id}/`, payload)
                  : await api.post<LiveClass>('/live-classes/', payload)
                onClose()
                await saved(liveClass ? 'Live class updated' : 'Live class scheduled and students notified')
                onSaved?.(res)
              }}
            />
          )
        }}
      </Loaded>
    </Modal>
  )
}
