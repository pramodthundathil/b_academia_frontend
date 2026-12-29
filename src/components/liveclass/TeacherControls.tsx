import type { ClassroomProps } from './ClassroomFrame'
import { LeaveButton, MediaButton } from './controls'
import { RecordButton } from './RecordButton'

type Props = ClassroomProps & { canRecord?: boolean; onRecording?: () => void; onEnd?: (isRecording: boolean) => void }

export function TeacherControls({ room, state, path, canRecord, onRecording, onEnd }: Props) {
  return (
    <>
      <MediaButton room={room} state={state} kind="audio" />
      <MediaButton room={room} state={state} kind="video" />
      <MediaButton room={room} state={state} kind="screen" />
      {canRecord && <RecordButton room={room} state={state} path={path} onChange={onRecording} />}
      <LeaveButton room={room} />
      {onEnd && <button type="button" className="btn-bad" onClick={() => onEnd(state.recording)}>End class</button>}
    </>
  )
}
