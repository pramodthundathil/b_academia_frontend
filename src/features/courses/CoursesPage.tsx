import { Link, useNavigate } from 'react-router'
import { Cover } from '../../components/Brand'
import { DataList } from '../../components/DataList'
import { Icon } from '../../components/icons'
import { saved } from '../../components/toast'
import { Badge, PageHead } from '../../components/ui'
import { api } from '../../lib/api'
import { date } from '../../lib/format'
import { useNew } from '../../lib/hooks'
import { useCan } from '../../lib/session'
import type { Course } from '../../lib/types'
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
                <span className="hidden w-20 shrink-0 overflow-hidden rounded-xl sm:block">
                  <Cover title={c.title} className="h-12" />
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
          { head: 'Status', cell: (c) => <Badge value={c.status} /> },
          { head: 'Active students', cell: (c) => c.students },
          { head: 'Added', sort: 'added', cell: (c) => date(c.created_at) },
        ]}
        empty="No courses yet."
      />
      {open && can('course.create') && (
        <CourseForm
          onClose={() => setOpen(false)}
          onSubmit={async (data) => {
            const { id } = await api.post<Course>('/courses/', data)
            navigate(`/courses/${id}`)
            await saved('Course added')
          }}
        />
      )}
    </>
  )
}
