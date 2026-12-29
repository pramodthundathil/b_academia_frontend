import { useState } from 'react'
import { Modal } from '../ui'

export function EndClassModal({ isRecording, onEnd, onClose }: { isRecording: boolean; onEnd: () => Promise<unknown>; onClose: () => void }) {
  const [isBusy, setBusy] = useState(false)
  return (
    <Modal title="End this class for everyone?" onClose={onClose}>
      <p>Everyone is put out of the room, and the class cannot be started again.{isRecording && ' The recording stops too, and is saved to the topic.'}</p>
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <button type="button" className="btn-plain" onClick={onClose}>Keep teaching</button>
        <button
          type="button"
          className="btn-bad"
          disabled={isBusy}
          onClick={async () => {
            setBusy(true)
            await onEnd()
            onClose()
          }}
        >
          End for everyone
        </button>
      </div>
    </Modal>
  )
}
