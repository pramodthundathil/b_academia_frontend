import { useEffect, useRef } from 'react'
import { Icon } from '../icons'

type Props = {
  name: string
  video?: MediaStreamTrack | false
  isMuted: boolean
  handRaised?: boolean
  /** Shown over the picture, such as "Connecting…". */
  note?: string
  mirrored?: boolean
  /** Show all of the picture. A shared screen must not be cropped. */
  whole?: boolean
  children?: React.ReactNode
}

export function VideoTile({ name, video, isMuted, handRaised, note, mirrored, whole, children }: Props) {
  const ref = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    if (!ref.current || !video) return
    ref.current.srcObject = new MediaStream([video])
  }, [video])

  return (
    <figure aria-label={name} className={`relative overflow-hidden rounded-xl bg-white/8 ${whole ? 'h-full min-h-64' : 'aspect-video'}`}>
      {video ? (
        <video ref={ref} autoPlay playsInline muted className={`size-full ${whole ? 'object-contain' : 'object-cover'} ${mirrored ? '-scale-x-100' : ''}`} />
      ) : (
        <div aria-hidden className="flex size-full items-center justify-center">
          <span className="flex size-16 items-center justify-center rounded-full bg-white/15 font-display text-2xl text-white max-sm:mb-5 max-sm:size-8 max-sm:text-base">{name.charAt(0).toUpperCase()}</span>
        </div>
      )}
      {note && <p className="absolute inset-x-0 top-0 bg-ink/70 px-3 py-1.5 text-xs text-white">{note}</p>}
      <figcaption className="absolute inset-x-2 bottom-2 max-sm:inset-x-1 max-sm:bottom-1 flex items-center justify-between gap-2 text-xs text-white">
        <span className="flex min-w-0 items-center gap-1.5 rounded-lg bg-ink/75 px-2 py-1">
          {isMuted && <Icon name="mute" className="size-3.5 text-white/80" />}
          <span className="truncate">{name}</span>
          {isMuted && <span className="sr-only">, microphone off</span>}
          {handRaised && <span className="shrink-0 rounded bg-warn-bg px-1.5 font-medium whitespace-nowrap text-warn">Hand raised</span>}
        </span>
        {children}
      </figcaption>
    </figure>
  )
}

/** Plays one person's voice. Kept apart from the picture, so sound continues when video stops. */
export function Voice({ track }: { track: MediaStreamTrack }) {
  const ref = useRef<HTMLAudioElement>(null)
  useEffect(() => {
    const audio = ref.current
    if (!audio) return
    audio.srcObject = new MediaStream([track])
    const play = () => void audio.play().catch(() => {})
    // Some browsers stay silent until the page is pressed.
    audio.play().catch(() => document.addEventListener('pointerdown', play, { once: true }))
    return () => document.removeEventListener('pointerdown', play)
  }, [track])
  return <audio ref={ref} />
}
