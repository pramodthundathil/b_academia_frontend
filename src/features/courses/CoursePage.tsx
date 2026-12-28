import { useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { FormModal } from '../../components/Form'
import { act, saved } from '../../components/toast'
import { Badge, Details, Loaded, PageHead } from '../../components/ui'
import { api } from '../../lib/api'
import { useApi } from '../../lib/query'
import { useCan } from '../../lib/session'
import type { CourseDetail } from '../../lib/types'
import { EnrollmentList } from '../enrollments/EnrollmentList'
import { CourseForm } from './CourseForm'
import { Builder } from './Builder'
import { CourseAssignments } from './CourseAssignments'
import { CourseAttendance } from './CourseAttendance'
import { CourseExams } from './CourseExams'
import { CourseLiveClasses } from './CourseLiveClasses'
import { CourseMaterials } from './CourseMaterials'
import { ScoreCardList } from '../scorecards/ScoreCardList'
import { Plans } from './Plans'
import { StudentsProgress } from './StudentsProgress'
import { Trainers } from './Trainers'

export default function CoursePage() {
  const { id } = useParams()
  const base = `/courses/${id}/`
  const query = useApi<CourseDetail>(base)
  const can = useCan()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [open, setOpen] = useState<'edit' | 'delete' | null>(null)
  const tab = params.get('tab') ?? 'curriculum'
  const move = (to: string, done: string) => act(() => api.post(`${base}${to}/`), done)

  return (
    <Loaded query={query}>
      {(c) => (
        <>
          <PageHead title={<span className="flex flex-wrap items-center gap-3">{c.title} <Badge value={c.status} /></span>}>
            {can('course.delete') && c.status !== 'published' && (
              <button type="button" className="btn-plain" onClick={() => setOpen('delete')}>
                Delete
              </button>
            )}
            {can('course.publish') && c.status !== 'archived' && (
              <button type="button" className="btn-plain" onClick={() => move('archive', 'Course archived')}>
                Archive
              </button>
            )}
            {can('course.update') && (
              <button type="button" className="btn-plain" onClick={() => setOpen('edit')}>
                Edit
              </button>
            )}
            {can('course.publish') &&
              (c.status === 'published' ? (
                <button type="button" className="btn-plain" onClick={() => move('unpublish', 'Course is a draft again')}>
                  Unpublish
                </button>
              ) : (
                <button type="button" className="btn-main" disabled={c.missing_to_publish.length > 0} onClick={() => move('publish', 'Course published')}>
                  Publish
                </button>
              ))}
          </PageHead>
          {c.status !== 'published' && c.missing_to_publish.length > 0 && (
            <p className="mb-4 rounded-lg bg-warn-bg px-4 py-3 text-warn">Before publishing, add {c.missing_to_publish.join(', ')}.</p>
          )}
          {tab === 'curriculum' && <Builder courseId={c.id} />}
          {tab === 'materials' && <CourseMaterials courseId={c.id} />}
          {tab === 'live' && <CourseLiveClasses courseId={c.id} />}
          {tab === 'attendance' && <CourseAttendance courseId={c.id} />}
          {tab === 'assignments' && <CourseAssignments courseId={c.id} />}
          {tab === 'exams' && <CourseExams courseId={c.id} />}
          {tab === 'plans' && <Plans courseId={c.id} />}
          {tab === 'trainers' && <Trainers course={c} />}
          {tab === 'students' && <StudentsProgress courseId={c.id} />}
          {tab === 'scorecards' && <ScoreCardList courseId={c.id} empty="No students in this course yet." />}
          {tab === 'about' && (
            <div className="card space-y-4">
              {c.description && <p className="whitespace-pre-line">{c.description}</p>}
              <Details
                items={[
                  ['Category', c.category_name],
                  ['Level', c.level],
                  ['Language', c.language],
                  ['Access', `${c.access_months} months`],
                  ['Pass mark', `${c.pass_percentage}%`],
                ]}
              />
            </div>
          )}
          {tab === 'enrolments' && <EnrollmentList fixed={{ course: c.id }} hide="course" empty="No students in this course yet." />}
          {open === 'edit' && (
            <CourseForm
              course={c}
              onClose={() => setOpen(null)}
              onSubmit={async (data) => {
                await api.patch(base, data)
                setOpen(null)
                await saved('Course saved')
              }}
            />
          )}
          {open === 'delete' && (
            <FormModal
              title={`Delete ${c.title}?`}
              submit="Delete"
              danger
              fields={[]}
              onClose={() => setOpen(null)}
              onSubmit={async () => {
                await api.delete(base)
                navigate('/courses')
                await saved('Course deleted')
              }}
            >
              <p>Its curriculum and fee plans are deleted too. This cannot be undone.</p>
            </FormModal>
          )}
        </>
      )}
    </Loaded>
  )
}
