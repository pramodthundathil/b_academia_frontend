import type { ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { DataList } from '../../components/DataList'
import { classKind, KindLabel, materialKind } from '../../components/Kind'
import { Bar } from '../../components/Progress'
import { Badge, Who } from '../../components/ui'
import { ago, date, label, liveMark, marks, spent, when, words } from '../../lib/format'
import { useApi } from '../../lib/query'
import { useCan } from '../../lib/session'
import type { Assignment, AuditEntry, Exam, LibraryMaterial, LiveClass, TrainerCourse, TrainerStudent, TrainerSummary } from '../../lib/types'
import { counts } from './counts'
import { Stat, Stats, Tabs } from './report'

const TABS: { key: string; label: string; permission?: string }[] = [
  { key: '', label: 'Overview' },
  { key: 'classes', label: 'Live classes', permission: 'live.view' },
  { key: 'students', label: 'Students', permission: 'progress.view_students' },
  { key: 'assignments', label: 'Assignments', permission: 'assignment.view' },
  { key: 'exams', label: 'Exams', permission: 'exam.view' },
  { key: 'files', label: 'Files', permission: 'course.view' },
  { key: 'audit', label: 'Audit log', permission: 'report.view' },
]

/** Everything about one trainer's teaching. */
export function TrainerReport({ id, about }: { id: string; about: ReactNode }) {
  const can = useCan()
  const [params] = useSearchParams()
  const tabs = TABS.filter((t) => !t.permission || can(t.permission))
  const tab = tabs.find((t) => t.key === params.get('tab'))?.key ?? ''
  return (
    <>
      <Tabs name="Trainer" tabs={tabs} now={tab} />
      {tab === '' && (
        <>
          {about}
          <Numbers id={id} />
          {can('course.view') && <Courses id={id} />}
        </>
      )}
      {tab === 'classes' && <Classes id={id} />}
      {tab === 'students' && <Students id={id} />}
      {tab === 'assignments' && <Assignments id={id} />}
      {tab === 'exams' && <Exams id={id} />}
      {tab === 'files' && <Files id={id} />}
      {tab === 'audit' && <Audit id={id} />}
    </>
  )
}

function Numbers({ id }: { id: string }) {
  const query = useApi<TrainerSummary>(`/trainers/${id}/summary/`)
  return (
    <Stats query={query}>
      {({ courses, files, classes: c, students, assignments: a, exams: e }) => (
        <>
          {c && (
            <Stat to="classes" icon="video" title="Live classes" value={c.total} note={c.seconds > 0 ? `${spent(c.seconds)} taught` : 'None taught yet'}>
              {counts([c.live, 'live now'], [c.ended, 'ended'], [c.upcoming, 'upcoming'], [c.cancelled, 'cancelled'])}
              {c.average_attendance !== null && <span className="block">{c.average_attendance} students in a class on average</span>}
            </Stat>
          )}
          {students && (
            <Stat to="students" icon="users" title="Students" value={students.total} note={`${students.percent}% average progress`}>
              {courses && `In ${courses.total} ${courses.total === 1 ? 'course' : 'courses'}, ${courses.published} published`}
            </Stat>
          )}
          {a && (
            <Stat to="assignments" icon="pencil" title="Assignments" value={a.total} note={`${a.marked_by_trainer} marked by this trainer`}>
              {a.to_mark > 0 && <span className="text-warn">{a.to_mark} waiting to be marked</span>}
            </Stat>
          )}
          {e && (
            <Stat to="exams" icon="exam" title="Exams" value={e.total} note={e.average === null ? 'No results yet' : `${e.average}% average result`}>
              {counts([e.marked_by_trainer, 'marked by this trainer'], [e.to_mark, 'to mark'], [e.requests, 'asking for a time'])}
            </Stat>
          )}
          {files && (
            <Stat to="files" icon="folder" title="Files uploaded" value={files.total} note={`${files.videos} ${files.videos === 1 ? 'video' : 'videos'}, ${files.total - files.videos} other`} />
          )}
        </>
      )}
    </Stats>
  )
}

const Percent = ({ percent, name }: { percent: number; name: string }) => (
  <div className="w-36">
    <p className="mb-1">{percent}%</p>
    <Bar percent={percent} label={name} />
  </div>
)

function Courses({ id }: { id: string }) {
  return (
    <>
      <h2 className="mb-3 text-lg">Courses they teach</h2>
      <DataList<TrainerCourse>
        url={`/trainers/${id}/courses/`}
        columns={[
          {
            head: 'Course',
            cell: (c) => (
              <Link to={`/courses/${c.id}`} className="link">
                {c.title}
              </Link>
            ),
          },
          { head: 'Status', cell: (c) => <Badge value={c.status} /> },
          { head: 'Active students', right: true, cell: (c) => c.students },
          { head: 'Average progress', cell: (c) => <Percent percent={c.percent} name={`${c.title} progress`} /> },
          { head: 'Classes they held', right: true, cell: (c) => c.classes_held },
          { head: 'To mark', right: true, cell: (c) => c.to_mark || '–' },
        ]}
        empty="Not teaching any course yet. Add them under Setup in a course."
      />
    </>
  )
}

function Classes({ id }: { id: string }) {
  return (
    <>
      <p className="mb-4 text-ink-2">Classes this trainer started, or scheduled and has not started yet.</p>
      <DataList<LiveClass>
        url="/live-classes/"
        fixed={{ host: id }}
        search="Search class, lesson or course"
        filters={[
          {
            name: 'status',
            label: 'Status',
            options: [
              { value: 'live', label: 'Live now' },
              { value: 'scheduled', label: 'Upcoming' },
              { value: 'ended', label: 'Ended' },
              { value: 'cancelled', label: 'Cancelled' },
            ],
          },
        ]}
        rowClass={(c) => liveMark(c.status)}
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
                <p className="text-xs text-ink-2">{[c.course_title, c.subject_title, c.lesson_title].join(' · ')}</p>
              </>
            ),
          },
          { head: 'Scheduled', sort: 'scheduled', cell: (c) => when(c.scheduled_at) },
          { head: 'Started', cell: (c) => when(c.started_at) },
          { head: 'Time taught', right: true, cell: (c) => (c.started_at && c.ended_at ? spent((Date.parse(c.ended_at) - Date.parse(c.started_at)) / 1000) : '–') },
          { head: 'Status', cell: (c) => <Badge value={c.status} /> },
          { head: 'Attended', right: true, cell: (c) => c.attended_count || '–' },
        ]}
        empty="No live classes yet."
      />
    </>
  )
}

function Students({ id }: { id: string }) {
  const can = useCan()
  return (
    <DataList<TrainerStudent>
      url={`/trainers/${id}/students/`}
      search="Search student or course"
      columns={[
        { head: 'Student', sort: 'student', cell: (s) => <Who name={s.student} to={can('student.view') ? `/students/${s.student_id}` : undefined} note={s.student_email} /> },
        {
          head: 'Course',
          cell: (s) => (
            <Link to={`/courses/${s.course_id}/students/${s.id}`} className="link">
              {s.course}
            </Link>
          ),
        },
        {
          head: 'Progress',
          cell: (s) => (
            <div className="w-36">
              <p className="mb-1">
                {s.percent}% <span className="text-ink-2">({s.done} of {s.total})</span>
              </p>
              <Bar percent={s.percent} label={`${s.student} progress in ${s.course}`} />
            </div>
          ),
        },
        { head: 'Last active', sort: 'active', cell: (s) => ago(s.last_active) },
        { head: 'Access until', cell: (s) => date(s.access_expires_at) },
      ]}
      empty="No active students in their courses yet."
    />
  )
}

function Assignments({ id }: { id: string }) {
  return (
    <>
      <p className="mb-4 text-ink-2">Every assignment in the courses this trainer teaches.</p>
      <DataList<Assignment>
        url="/assignments/"
        fixed={{ trainer: id }}
        search="Search assignment, subject or course"
        filters={[{ name: 'show', label: 'Show', options: [{ value: 'to_mark', label: 'To mark' }, { value: 'open', label: 'Open' }, { value: 'past_due', label: 'Past due' }, { value: 'hidden', label: 'Hidden' }] }]}
        columns={[
          {
            head: 'Assignment',
            sort: 'title',
            cell: (a) => (
              <>
                <Link to={`/courses/${a.course_id}/assignments/${a.id}`} className="link">
                  {a.title}
                </Link>
                <p className="text-xs text-ink-2">{[a.course_title, a.subject_title].join(' · ')}</p>
              </>
            ),
          },
          { head: 'Status', cell: (a) => <Badge value={a.is_published ? 'published' : 'draft'}>{a.is_published ? 'Shown' : 'Hidden'}</Badge> },
          { head: 'Due', sort: 'due', cell: (a) => (a.due_at ? when(a.due_at) : 'No date') },
          { head: 'Handed in', right: true, cell: (a) => a.handed_in },
          { head: 'To mark', right: true, cell: (a) => a.to_mark || '–' },
        ]}
        empty="No assignments in their courses yet."
      />
    </>
  )
}

function Exams({ id }: { id: string }) {
  return (
    <>
      <p className="mb-4 text-ink-2">Every exam in the courses this trainer teaches.</p>
      <DataList<Exam>
        url="/exams/"
        fixed={{ trainer: id }}
        search="Search exam or course"
        filters={[{ name: 'show', label: 'Show', options: [{ value: 'to_mark', label: 'To mark' }, { value: 'requests', label: 'Requests' }, { value: 'published', label: 'Published' }, { value: 'draft', label: 'Draft' }] }]}
        columns={[
          {
            head: 'Exam',
            sort: 'title',
            cell: (e) => (
              <>
                <Link to={`/courses/${e.course}/exams/${e.id}`} className="link">
                  {e.title}
                </Link>
                <p className="text-xs text-ink-2">{e.course_title}</p>
              </>
            ),
          },
          { head: 'Status', cell: (e) => <Badge value={e.is_published ? 'published' : 'draft'} /> },
          { head: 'Questions', cell: (e) => `${e.questions_count ?? 0}, ${marks(e.total_marks ?? 0)} marks` },
          { head: 'Taken', right: true, cell: (e) => e.taken },
          { head: 'Requests', right: true, cell: (e) => e.requests || '–' },
          { head: 'To mark', right: true, cell: (e) => e.to_mark || '–' },
        ]}
        empty="No exams in their courses yet."
      />
    </>
  )
}

function Files({ id }: { id: string }) {
  return (
    <DataList<LibraryMaterial>
      url="/materials/"
      fixed={{ uploaded_by: id }}
      search="Search files"
      filters={[{ name: 'kind', label: 'Kind', options: [{ value: 'recording', label: 'Videos' }, { value: 'reference', label: 'Files' }, { value: 'link', label: 'Links' }] }]}
      columns={[
        {
          head: 'Name',
          sort: 'title',
          cell: (m) => (
            <>
              <KindLabel kind={materialKind(m)} />
              <span className="font-medium">{m.title}</span>
            </>
          ),
        },
        {
          head: 'Course',
          cell: (m) => (
            <>
              <Link to={`/courses/${m.course_id}?tab=materials`} className="link">
                {m.course}
              </Link>
              <p className="text-xs text-ink-2">{[m.subject, m.topic].filter(Boolean).join(' · ') || 'Whole course'}</p>
            </>
          ),
        },
        { head: 'Status', cell: (m) => <Badge value={m.status} /> },
        { head: 'Added', sort: 'added', cell: (m) => when(m.created_at) },
      ]}
      empty="Nothing uploaded yet."
    />
  )
}

const MOST_SHOWN = 80

/** A stored value, as short plain words. */
function shown(value: unknown): string {
  if (value === null || value === undefined || value === '') return '–'
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (Array.isArray(value)) return value.map(shown).join(', ') || '–'
  if (typeof value === 'object') return JSON.stringify(value)
  const text = String(value)
  if (/^\d{4}-\d\d-\d\dT/.test(text)) return when(text)
  const plain = text.includes('<') ? words(text) : text
  return plain.length > MOST_SHOWN ? `${plain.slice(0, MOST_SHOWN)}…` : plain || '–'
}

function Audit({ id }: { id: string }) {
  return (
    <>
      <p className="mb-4 text-ink-2">What this trainer did, latest first. Nobody can change or delete these entries here.</p>
      <DataList<AuditEntry>
        url={`/trainers/${id}/audit/`}
        filters={[{ name: 'area', label: 'About', options: [{ value: 'classes', label: 'Live classes' }, { value: 'exams', label: 'Exams' }, { value: 'assignments', label: 'Assignments' }, { value: 'content', label: 'Course content' }] }]}
        columns={[
          { head: 'When', cell: (a) => when(a.created_at) },
          { head: 'Action', cell: (a) => <span className="font-medium">{label(a.action.replace('.', ' '))}</span> },
          { head: 'On', cell: (a) => a.what },
          {
            head: 'Details',
            cell: (a) =>
              a.changes.length || a.reason ? (
                <ul className="space-y-0.5 text-xs">
                  {a.changes.map((c) => (
                    <li key={c.field}>
                      <span className="text-ink-2">{label(c.field)}:</span> {c.old !== null && `${shown(c.old)} → `}
                      {shown(c.new)}
                    </li>
                  ))}
                  {a.reason && (
                    <li>
                      <span className="text-ink-2">Note:</span> {shown(a.reason)}
                    </li>
                  )}
                </ul>
              ) : (
                '–'
              ),
          },
          { head: 'IP address', cell: (a) => a.ip ?? '–' },
        ]}
        empty="Nothing recorded yet."
      />
    </>
  )
}
