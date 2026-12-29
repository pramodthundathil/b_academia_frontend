import { type ControlsProps, OFF, ON } from './controls'

export function RaiseHandButton({ room, state: { me, status } }: ControlsProps) {
  const isUp = !!me?.hand_raised
  return (
    <button type="button" aria-pressed={isUp} disabled={status !== 'joined'} className={isUp ? ON : OFF} onClick={() => room.raiseHand(!isUp)}>
      {isUp ? 'Lower hand' : 'Raise hand'}
    </button>
  )
}
