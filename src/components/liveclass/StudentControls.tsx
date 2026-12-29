import { type ControlsProps, LeaveButton, MediaButton } from './controls'
import { RaiseHandButton } from './RaiseHandButton'

export function StudentControls({ room, state }: ControlsProps) {
  const { me } = state
  const blocked = me && [!me.audio_allowed && 'microphone', !me.video_allowed && 'camera'].filter(Boolean).join(' and ')
  return (
    <>
      <MediaButton room={room} state={state} kind="audio" />
      <MediaButton room={room} state={state} kind="video" />
      <RaiseHandButton room={room} state={state} />
      <LeaveButton room={room} />
      {blocked && <p className="w-full text-center text-xs text-white/75">Your teacher decides when you can use your {blocked}. Raise your hand to ask.</p>}
    </>
  )
}
