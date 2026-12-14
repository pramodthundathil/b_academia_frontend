import { Empty, PageHead } from '../../components/ui'
import { FileList } from '../courses/FileList'
import { useCourse } from './LearnLayout'

/** Files for the whole course. Those of one topic are inside that topic. */
export default function CourseFilesPage() {
  const { materials } = useCourse()
  return (
    <>
      <PageHead title="Course files" note="For the whole course. Each topic also has its own materials." />
      <div className="card py-2">{materials.length ? <FileList materials={materials} /> : <Empty>No files for the whole course yet.</Empty>}</div>
    </>
  )
}
