import { useState } from 'react'
import { Link } from 'react-router'
import { DataList } from '../../components/DataList'
import { Icon } from '../../components/icons'
import { classKind, KindLabel } from '../../components/Kind'
import { Badge } from '../../components/ui'
import { liveMark, when } from '../../lib/format'
import { useCan } from '../../lib/session'
import type { LiveClass } from '../../lib/types'
import { LiveClassForm } from './LiveClassForm'

/** All live classes scheduled for a course. */
export function CourseLiveClasses({ courseId }: { courseId: string }) {
  const can = useCan()
  const [scheduling, setScheduling] = useState(false)

  return (
    <>
      <DataList<LiveClass>
        url="/live-classes/"
        fixed={{ course: courseId }}
        search="Search live classes"
        action={
          can('live.schedule') && (
            <button type="button" className="btn-main" onClick={() => setScheduling(true)}>
              <Icon name="plus" /> Schedule live class
            </button>
          )
        }
        rowClass={(lc) => liveMark(lc.status)}
        columns={[
          {
            head: 'Session',
            sort: 'title',
            cell: (lc) => (
              <>
                <KindLabel kind={classKind(lc)} />
                <Link to={`/courses/${courseId}/live/${lc.id}`} className="link">
                  {lc.title}
                </Link>
              </>
            ),
          },
          {
            head: 'Lesson / Topic',
            cell: (lc) => (
              <span className="text-ink-2">
                {lc.lesson_title}
                {lc.topic_title ? ` · ${lc.topic_title}` : ''}
              </span>
            ),
          },
          { head: 'Scheduled time', sort: 'scheduled', cell: (lc) => when(lc.scheduled_at) },
          { head: 'Status', cell: (lc) => <Badge value={lc.status} /> },
          {
            head: 'Recording',
            cell: (lc) => (lc.recording ? <Badge value="published">Saved</Badge> : <span className="text-ink-2">–</span>),
          },
          { head: 'Attended', right: true, cell: (lc) => lc.attended_count || '–' },
          {
            head: '',
            right: true,
            cell: (lc) => (
              <Link to={`/courses/${courseId}/live/${lc.id}`} className="link">
                {lc.status === 'live' ? 'Open studio' : lc.status === 'scheduled' ? 'Manage' : 'Report'}
              </Link>
            ),
          },
        ]}
        empty="No live classes scheduled yet. Trainers can schedule live sessions on any lesson or topic."
      />
      {scheduling && <LiveClassForm courseId={courseId} onClose={() => setScheduling(false)} />}
    </>
  )
}
