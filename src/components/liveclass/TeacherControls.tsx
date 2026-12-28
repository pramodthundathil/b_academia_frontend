import { type ControlsProps, LeaveButton, MediaButton } from './controls'

export function TeacherControls({ room, state, onEnd }: ControlsProps & { onEnd?: () => void }) {
  return (
    <>
      <MediaButton room={room} state={state} kind="audio" />
      <MediaButton room={room} state={state} kind="video" />
      <MediaButton room={room} state={state} kind="screen" />
      <LeaveButton room={room} />
      {onEnd && <button type="button" className="btn-bad" onClick={onEnd}>End class</button>}
    </>
  )
}
