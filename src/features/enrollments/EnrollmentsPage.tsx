import { Icon } from '../../components/icons'
import { PageHead } from '../../components/ui'
import { useNew } from '../../lib/hooks'
import { useCan } from '../../lib/session'
import { EnrollForm } from './EnrollForm'
import { EnrollmentList } from './EnrollmentList'

export default function EnrollmentsPage() {
  const can = useCan()
  const [open, setOpen] = useNew()
  const allowed = can('enrollment.create') && can('student.view') && can('course.view')
  return (
    <>
      <PageHead title="Enrolments" note="Who is in which course, and until when.">
        {allowed && (
          <button type="button" className="btn-main" onClick={() => setOpen(true)}>
            <Icon name="plus" /> Enrol a student
          </button>
        )}
      </PageHead>
      <EnrollmentList empty="No students enrolled yet. Publish a course, then enrol a student." />
      {open && allowed && <EnrollForm onClose={() => setOpen(false)} />}
    </>
  )
}
