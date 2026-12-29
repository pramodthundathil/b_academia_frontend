import { useEffect, useState } from 'react'
import { DataList } from '../../components/DataList'
import { Badge, Failed, Loading, Modal, Who } from '../../components/ui'
import { spent, when } from '../../lib/format'
import { refreshWhere, useList } from '../../lib/query'
import type { AttendanceStay, LiveAttendanceRow, LiveClass, Page } from '../../lib/types'

/** Who was in a live class and for how long, as the server measured it. */
export function ClassAttendance({ liveClass }: { liveClass: LiveClass }) {
  const url = `/live-classes/${liveClass.id}/attendance/`
  const [open, setOpen] = useState<LiveAttendanceRow | null>(null)
  const live = liveClass.status === 'live'
  const refresh = () => refreshWhere((p) => p.startsWith(url))

  useEffect(() => {
    if (live) {
      const timer = setInterval(() => void refreshWhere((p) => p.startsWith(url)), 30_000) // as often as the server is told
      return () => clearInterval(timer)
    }
    // The exact times arrive a moment after the class ends.
    const timer = setTimeout(() => void refreshWhere((p) => p.startsWith(url)), 4000)
    return () => clearTimeout(timer)
  }, [live, url])

  return (
    <section aria-label="Attendance">
      <h2 className="mb-3 text-lg">Attendance</h2>
      <DataList<LiveAttendanceRow>
        url={url}
        search="Search students"
        filters={[
          {
            name: 'status',
            label: 'Status',
            options: live
              ? [
                  { value: 'joined', label: 'In class' },
                  { value: 'present', label: 'Left' },
                  { value: 'not_joined', label: 'Not joined' },
                ]
              : [
                  { value: 'present', label: 'Present' },
                  { value: 'left_early', label: 'Left early' },
                  { value: 'absent', label: 'Absent' },
                ],
          },
        ]}
        action={
          live && (
            <button type="button" className="btn-plain" onClick={() => void refresh()}>
              Refresh
            </button>
          )
        }
        columns={[
          { head: 'Student', sort: 'student', cell: (r) => <Who name={r.student} note={r.student_email} /> },
          {
            head: 'Status',
            cell: (r) => <Badge value={r.status}>{live && r.status === 'present' ? 'Left' : r.status === 'joined' ? 'In class' : undefined}</Badge>,
          },
          { head: 'Joined', sort: 'joined', cell: (r) => when(r.joined_at) },
          { head: 'Left', cell: (r) => (r.status === 'joined' ? 'In class' : when(r.left_at)) },
          { head: 'Time in class', sort: 'duration', right: true, cell: (r) => spent(r.duration_seconds) },
          {
            head: 'Times joined',
            right: true,
            cell: (r) =>
              r.stays ? (
                <button type="button" className="link" aria-label={`Times ${r.student} joined`} onClick={() => setOpen(r)}>
                  {r.stays}
                </button>
              ) : (
                '–'
              ),
          },
        ]}
        empty="No students can open this class yet."
      />
      {open && (
        <Modal title={open.student} onClose={() => setOpen(null)}>
          <Stays path={`${url}${open.id}/stays/`} />
        </Modal>
      )}
    </section>
  )
}

function Stays({ path }: { path: string }) {
  const [page, setPage] = useState(1)
  const { data, error, refetch } = useList<Page<AttendanceStay>>(page > 1 ? `${path}?page=${page}` : path)
  if (error) return <Failed error={error} retry={refetch} />
  if (!data) return <Loading />
  return (
    <>
      <p className="mb-4 text-ink-2">Time without a connection is not counted.</p>
      <table className="list w-full text-left">
        <thead className="border-b border-line text-xs text-ink-2">
          <tr>
            <th className="py-2 font-medium">Joined</th>
            <th className="py-2 font-medium">Left</th>
            <th className="py-2 text-right font-medium">Time in class</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {data.results.map((s) => (
            <tr key={s.id}>
              <td data-label="Joined" className="py-2.5">{when(s.joined_at)}</td>
              <td data-label="Left" className="py-2.5">{s.left_at ? when(s.left_at) : 'In class'}</td>
              <td data-label="Time in class" className="py-2.5 sm:text-right">{spent(s.duration_seconds)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {(data.previous || data.next) && (
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" className="btn-plain" disabled={!data.previous} onClick={() => setPage(page - 1)}>
            Previous
          </button>
          <button type="button" className="btn-plain" disabled={!data.next} onClick={() => setPage(page + 1)}>
            Next
          </button>
        </div>
      )}
    </>
  )
}
