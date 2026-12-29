import { useState } from 'react'
import { api, messageOf } from '../../lib/api'
import type { ClassroomProps } from './ClassroomFrame'
import { OFF, ON } from './controls'

/** Our server records what it forwards, so nothing has to stay open on this computer. */
export function RecordButton({ room, state, path, onChange }: ClassroomProps & { onChange?: () => void }) {
  const [isBusy, setBusy] = useState(false)
  const isOn = state.recording
  const name = isOn ? 'Stop recording' : 'Start recording'
  const press = async () => {
    setBusy(true)
    try {
      await api.post(`${path}/recordings/${isOn ? 'stop' : 'start'}/`)
      onChange?.()
    } catch (error) {
      room.tell(messageOf(error))
    } finally {
      setBusy(false)
    }
  }
  return (
    <button type="button" aria-label={name} title={name} className={isOn ? ON : OFF} disabled={isBusy || state.status !== 'joined'} onClick={() => void press()}>
      <span aria-hidden className={`size-3 bg-bad ${isOn ? 'rounded-[2px]' : 'rounded-full'}`} /> <span className="max-md:hidden">{isOn ? 'Stop' : 'Record'}</span>
    </button>
  )
}
