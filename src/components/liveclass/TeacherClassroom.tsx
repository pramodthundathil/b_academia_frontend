import { ClassroomFrame, type ClassroomProps } from './ClassroomFrame'
import { TeacherControls } from './TeacherControls'

export type TeacherExtras = { canRecord?: boolean; onRecording?: () => void; onEndClass?: (isRecording: boolean) => void }

export function TeacherClassroom({ canRecord, onRecording, onEndClass, ...props }: ClassroomProps & TeacherExtras) {
  return (
    <ClassroomFrame {...props} isHost>
      <TeacherControls {...props} canRecord={canRecord} onRecording={onRecording} onEnd={onEndClass} />
    </ClassroomFrame>
  )
}
