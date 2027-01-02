import { Link, useNavigate } from 'react-router'
import { Cover } from '../../components/Brand'
import { DataList } from '../../components/DataList'
import { TrainerNames } from '../../components/TrainerNames'
import { Icon } from '../../components/icons'
import { saved } from '../../components/toast'
import { Badge, PageHead } from '../../components/ui'
import { api, messageOf } from '../../lib/api'
import { date } from '../../lib/format'
import { useNew } from '../../lib/hooks'
import { useCan } from '../../lib/session'
import type { Course } from '../../lib/types'
import { saveCourseImage } from '../../lib/upload'
import { CourseForm } from './CourseForm'

export default function CoursesPage() {
  const can = useCan()
  const navigate = useNavigate()
  const [open, setOpen] = useNew()
  return (
    <>
      <PageHead title="Courses" note="Everything your academy teaches.">
        {can('course.create') && (
          <button type="button" className="btn-main" onClick={() => setOpen(true)}>
            <Icon name="plus" /> Add course
          </button>
        )}
      </PageHead>
      <DataList<Course>
        url="/courses/"
        search="Search courses"
        filters={[
          {
            name: 'status',
            label: 'Status',
            options: [
              { value: 'draft', label: 'Draft' },
              { value: 'published', label: 'Published' },
              { value: 'archived', label: 'Archived' },
            ],
          },
        ]}
        columns={[
          {
            head: 'Course',
            sort: 'title',
            cell: (c) => (
              <div className="flex items-center gap-4">
                <span className="w-16 shrink-0 sm:w-24">
                  <Cover title={c.title} image={c.image} className="rounded-lg" />
                </span>
                <div className="min-w-0">
                  <Link to={`/courses/${c.id}`} className="font-medium break-words hover:text-link hover:underline">
                    {c.title}
                  </Link>
                  <p className="text-xs text-ink-2">{[c.category_name, c.level].filter(Boolean).join(', ')}</p>
                </div>
              </div>
            ),
          },
          { head: 'Trainer', cell: (c) => <TrainerNames names={c.trainer_names} /> },
          { head: 'Status', cell: (c) => <Badge value={c.status} /> },
          { head: 'Active students', cell: (c) => c.students },
          { head: 'Added', sort: 'added', cell: (c) => date(c.created_at) },
        ]}
        empty="No courses yet."
      />
      {open && can('course.create') && (
        <CourseForm
          onClose={() => setOpen(false)}
          onSubmit={async (data, image) => {
            const { id } = await api.post<Course>('/courses/', data)
            let message = 'Course added'
            // The course is there by now, so a problem with its picture must not add it again.
            await saveCourseImage(id, image).catch((error) => (message = `Course added, without its picture. ${messageOf(error)}`))
            navigate(`/courses/${id}`)
            await saved(message)
          }}
        />
      )}
    </>
  )
}
