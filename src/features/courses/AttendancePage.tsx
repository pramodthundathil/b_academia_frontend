import { Link } from 'react-router'
import { DataList } from '../../components/DataList'
import { PageHead } from '../../components/ui'
import { spent, when } from '../../lib/format'
import type { LiveClass } from '../../lib/types'

const lasted = (c: LiveClass) => (c.started_at && c.ended_at ? spent((Date.parse(c.ended_at) - Date.parse(c.started_at)) / 1000) : '–')

/** Attendance of every live class that has ended, in all the courses this person may see. */
export default function AttendancePage() {
  return (
    <>
      <PageHead title="Attendance" note="Live classes that have ended. Open one to see who was there and for how long." />
      <DataList<LiveClass>
        url="/live-classes/"
        fixed={{ status: 'ended', ordering: '-scheduled' }}
        search="Search class, lesson or course"
        filters={[
          {
            name: 'ended_within',
            label: 'Period',
            options: [
              { value: '7', label: '7 days' },
              { value: '30', label: '30 days' },
              { value: '90', label: '90 days' },
            ],
          },
        ]}
        columns={[
          {
            head: 'Class',
            sort: 'title',
            cell: (c) => (
              <>
                <Link to={`/courses/${c.course}/live/${c.id}`} className="link">
                  {c.title}
                </Link>
                <p className="text-xs text-ink-2">{c.course_title}</p>
              </>
            ),
          },
          { head: 'Teacher', cell: (c) => c.host_name || '–' },
          { head: 'Scheduled', sort: 'scheduled', cell: (c) => when(c.scheduled_at) },
          { head: 'Lasted', right: true, cell: lasted },
          { head: 'Students who came', right: true, cell: (c) => c.attended_count },
          { head: 'Present', right: true, cell: (c) => c.present_count },
        ]}
        empty="No live class has ended yet."
      />
    </>
  )
}
