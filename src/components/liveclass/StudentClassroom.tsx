import { ClassroomFrame, type ClassroomProps } from './ClassroomFrame'
import { StudentControls } from './StudentControls'

export function StudentClassroom(props: ClassroomProps) {
  return (
    <ClassroomFrame {...props} isHost={false}>
      <StudentControls room={props.room} state={props.state} />
    </ClassroomFrame>
  )
}
