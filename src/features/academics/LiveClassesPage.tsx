import { useState } from 'react'
import { Link } from 'react-router'
import { DataList } from '../../components/DataList'
import { Icon } from '../../components/icons'
import { classKind, KindLabel } from '../../components/Kind'
import { Badge, PageHead } from '../../components/ui'
import { liveMark, when } from '../../lib/format'
import { useNew } from '../../lib/hooks'
import { useCan } from '../../lib/session'
import type { LiveClass } from '../../lib/types'
import { LiveClassForm } from '../courses/LiveClassForm'
import { ChooseCourse, PLACE, subjectGroup, usePlace } from './shared'

const canChange = (c: LiveClass) => c.status === 'scheduled' || c.status === 'live'

/** Every live class, subject by subject. A trainer sees those of their own courses. */
export default function LiveClassesPage() {
  const can = useCan()
  const place = usePlace()
  const [isOpen, setOpen] = useNew()
  const [picked, setPicked] = useState('')
  const [editing, setEditing] = useState<LiveClass>()
  const course = place.course || picked
  const close = () => {
    setPicked('')
    setOpen(false)
  }
  return (
    <>
      <PageHead title="Live classes" note="Classes of every course, subject by subject." />
      <DataList<LiveClass>
        url="/live-classes/"
        fixed={{ group: 'subject' }}
        search="Search class, lesson or course"
        pickers={PLACE}
        kpis={[
          { show: '', label: 'All classes', icon: 'video' },
          { show: 'live', label: 'Live now', icon: 'play', tone: 'ok' },
          { show: 'scheduled', label: 'Upcoming', icon: 'calendar' },
          { show: 'ended', label: 'Ended', icon: 'clock' },
          { show: 'recorded', label: 'Recorded', icon: 'file', tone: 'warn' },
          { show: 'cancelled', label: 'Cancelled', icon: 'close', tone: 'bad' },
        ]}
        filters={[
          {
            name: 'show',
            label: 'Status',
            options: [
              { value: 'live', label: 'Live now' },
              { value: 'scheduled', label: 'Upcoming' },
              { value: 'ended', label: 'Ended' },
              { value: 'recorded', label: 'Recorded' },
              { value: 'cancelled', label: 'Cancelled' },
            ],
          },
        ]}
        action={
          can('live.schedule') && (
            <button type="button" className="btn-main" onClick={() => setOpen(true)}>
              <Icon name="plus" /> Schedule live class
            </button>
          )
        }
        rowClass={(c) => liveMark(c.status)}
        groupBy={(c) => subjectGroup({ id: c.course, title: c.course_title }, { id: c.subject, title: c.subject_title }, '')}
        columns={[
          {
            head: 'Class',
            sort: 'title',
            cell: (c) => (
              <>
                <KindLabel kind={classKind(c)} />
                <Link to={`/courses/${c.course}/live/${c.id}`} className="link">
                  {c.title}
                </Link>
                <p className="text-xs text-ink-2">{[c.lesson_title, c.topic_title].filter(Boolean).join(' · ')}</p>
              </>
            ),
          },
          { head: 'Scheduled', sort: 'scheduled', cell: (c) => when(c.scheduled_at) },
          { head: 'Length', right: true, cell: (c) => `${c.duration_minutes} min` },
          { head: 'Teacher', cell: (c) => c.host_name || '–' },
          { head: 'Status', cell: (c) => <Badge value={c.status} /> },
          { head: 'Attended', right: true, cell: (c) => c.attended_count || '–' },
          {
            head: 'Actions',
            right: true,
            cell: (c) => (
              <span className="inline-flex gap-4">
                {can('live.update') && canChange(c) && (
                  <button type="button" aria-label={`Edit ${c.title}`} className="link" onClick={() => setEditing(c)}>
                    Edit
                  </button>
                )}
                <Link to={`/courses/${c.course}/live/${c.id}`} aria-label={`Open ${c.title}`} className="link">
                  Open
                </Link>
              </span>
            ),
          },
        ]}
        empty="No live classes yet. Schedule the first one."
      />
      {isOpen && (course ? <LiveClassForm courseId={course} onClose={close} /> : <ChooseCourse title="Schedule live class" onChoose={setPicked} onClose={close} />)}
      {editing && <LiveClassForm courseId={editing.course} liveClass={editing} onClose={() => setEditing(undefined)} />}
    </>
  )
}
