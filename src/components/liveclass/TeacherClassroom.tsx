import { ClassroomFrame, type ClassroomProps } from './ClassroomFrame'
import { TeacherControls } from './TeacherControls'

export type TeacherExtras = { isRecording?: boolean; onEndClass?: () => void }

export function TeacherClassroom({ isRecording, onEndClass, ...props }: ClassroomProps & TeacherExtras) {
  return (
    <ClassroomFrame {...props} isHost isRecording={isRecording}>
      <TeacherControls room={props.room} state={props.state} onEnd={onEndClass} />
    </ClassroomFrame>
  )
}
