import type { KeyboardEvent, ReactNode } from 'react'
import { useEffect, useRef, useState } from 'react'
import { clock } from '../lib/format'
import { Icon } from './icons'

type Range = [from: number, to: number]
export type Report = { ranges: Range[]; position: number; duration: number }
type Props = {
  src: string
  title: string
  /** Where they stopped last time, in seconds. */
  start?: number
  /** Parts already watched, shown on the seek bar. */
  seen?: Range[]
  /** Faint text over the picture, so a copied video shows whose it was. */
  watermark?: string
  /** Beside Play, before the first start: "18 min". */
  size?: string
  /** Shown over the picture when the video ends. */
  end?: ReactNode
  /** Something else to do when the video will not load. */
  instead?: ReactNode
  onStart?: () => void
  /** Told what was watched, about every ten seconds. Rejecting keeps it for the next report. */
  onReport?: (report: Report, closing: boolean) => Promise<unknown>
}

const EVERY = 10_000
const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2]
const SPOTS = ['top-4 left-4', 'top-4 right-4', 'bottom-20 right-4', 'bottom-20 left-4']
const SPEED_KEY = 'player-speed'
const savedSpeed = (): number => {
  try {
    return Number(localStorage.getItem(SPEED_KEY)) || 1
  } catch {
    return 1
  }
}

/** Our own video player. Give it a `key` per video: it keeps its first address, so refreshing the
 * page's data never restarts the picture. */
export function Player({ src, title, start = 0, seen = [], watermark, size, end, instead, onStart, onReport }: Props) {
  const [address] = useState(src)
  // Where they stopped. Kept from the moment the player opens: later reports must not move it.
  const [from, setFrom] = useState(start >= 3 ? start : 0)
  const [failed, setFailed] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [started, setStarted] = useState(false)
  const [ended, setEnded] = useState(false)
  const [time, setTime] = useState(0)
  const [length, setLength] = useState(0)
  const [speed, setSpeed] = useState(savedSpeed)
  const [muted, setMuted] = useState(false)
  const [spot, setSpot] = useState(0)
  const [watched, setWatched] = useState<Range[]>(seen)
  const box = useRef<HTMLDivElement>(null)
  const video = useRef<HTMLVideoElement>(null)

  // --- what was really watched: pieces of continuous play, never parts skipped over
  const piece = useRef<Range | null>(null)
  const unsent = useRef<Range[]>([])
  const sentAt = useRef(from) // the place the server knows
  const played = useRef(false)
  const report = useRef(onReport)
  useEffect(() => {
    report.current = onReport
  })

  const cut = () => {
    const p = piece.current
    piece.current = null
    if (p && p[1] - p[0] > 0.1) {
      unsent.current.push([Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100])
      setWatched((old) => [...old, p])
    }
  }
  const flush = useRef((_closing: boolean) => {})
  useEffect(() => {
    flush.current = (closing) => {
      cut()
      const v = video.current
      if (!report.current || !v || !v.duration || !Number.isFinite(v.duration)) return
      // Skipping ahead or back counts as a new place, even with nothing watched yet.
      const moved = played.current && Math.abs(v.currentTime - sentAt.current) > 1
      if (!unsent.current.length && !moved) return
      const before = sentAt.current
      sentAt.current = v.currentTime
      const ranges = unsent.current.splice(0, 50)
      report.current({ ranges, position: v.currentTime, duration: v.duration }, closing).catch(() => {
        unsent.current.unshift(...ranges)
        sentAt.current = before
      })
    }
  })
  useEffect(() => {
    const send = () => flush.current(false)
    const leave = () => flush.current(true)
    // On a phone, a hidden page may never come back: send it so that it survives that.
    const hide = () => flush.current(document.hidden)
    const timer = setInterval(send, EVERY)
    window.addEventListener('pagehide', leave)
    document.addEventListener('visibilitychange', hide)
    const v = video.current
    return () => {
      clearInterval(timer)
      window.removeEventListener('pagehide', leave)
      document.removeEventListener('visibilitychange', hide)
      video.current ??= v // still needed for the last report
      leave()
    }
  }, [])
  useEffect(() => {
    if (!watermark) return
    const timer = setInterval(() => setSpot((s) => (s + 1) % SPOTS.length), 30_000)
    return () => clearInterval(timer)
  }, [watermark])

  const tick = () => {
    const v = video.current!
    const t = v.currentTime
    setTime(t)
    if (v.paused || v.seeking) return
    const p = piece.current
    if (p && t >= p[1] && t - p[1] < 4) p[1] = t
    else {
      cut()
      piece.current = [t, t]
    }
  }

  // --- controls
  const seek = (t: number) => {
    const v = video.current!
    v.currentTime = Math.min(Math.max(t, 0), v.duration || 0)
    setTime(v.currentTime)
  }
  const toggle = () => {
    const v = video.current!
    if (v.paused) void v.play().catch(() => {})
    else v.pause()
  }
  const mute = () => {
    const v = video.current!
    v.muted = !v.muted
  }
  const changeSpeed = (value: number) => {
    setSpeed(value)
    video.current!.playbackRate = value
    try {
      localStorage.setItem(SPEED_KEY, String(value))
    } catch {
      // Private browsing: it just is not remembered.
    }
  }
  const full = () => {
    if (document.fullscreenElement) return void document.exitFullscreen()
    const v = video.current as HTMLVideoElement & { webkitEnterFullscreen?: () => void }
    if (box.current?.requestFullscreen) void box.current.requestFullscreen()
    else v.webkitEnterFullscreen?.() // iPhone
  }
  const keys = (e: KeyboardEvent) => {
    const on = e.target as HTMLElement
    if (e.ctrlKey || e.metaKey || e.altKey || on.tagName === 'SELECT') return
    if (e.key === ' ' && on.tagName === 'BUTTON') return
    const skip = { ArrowLeft: -10, ArrowRight: 10 }[e.key]
    if (skip) seek(video.current!.currentTime + skip)
    else if (e.key === ' ') toggle()
    else if (e.key === 'f') full()
    else if (e.key === 'm') mute()
    else return
    e.preventDefault()
  }

  // Opens the video afresh, at the place it had reached.
  const retry = () => {
    if (time >= 3) setFrom(time)
    setPlaying(false)
    setStarted(false)
    setFailed(false)
  }

  if (failed) {
    return (
      <div role="alert" className="flex min-h-72 w-full flex-col items-center justify-center rounded-2xl bg-ink p-6 text-center text-white sm:aspect-video sm:max-h-[75vh]">
        <h2 className="text-2xl">The video didn’t load</h2>
        <p className="mt-2 mb-6 max-w-md text-white/80">Check your connection and try again. If it still won’t play, tell your academy.</p>
        <div className="flex flex-wrap justify-center gap-3">
          <button type="button" className="btn-stage" onClick={retry}>
            Try again
          </button>
          {instead}
        </div>
      </div>
    )
  }
  const share = (t: number) => `${length ? Math.min(100, (t / length) * 100) : 0}%`
  const button = 'flex size-10 items-center justify-center rounded-lg hover:bg-white/15'
  return (
    <div ref={box} onKeyDown={keys} className="group relative overflow-hidden rounded-2xl bg-ink text-white">
      <video
        ref={video}
        src={address}
        preload="metadata"
        playsInline
        aria-label={title}
        className="aspect-video max-h-[75vh] w-full cursor-pointer in-[:fullscreen]:h-screen in-[:fullscreen]:max-h-none"
        onClick={started ? toggle : undefined}
        onContextMenu={watermark ? (e) => e.preventDefault() : undefined}
        onLoadedMetadata={(e) => {
          const v = e.currentTarget
          setLength(v.duration)
          v.playbackRate = speed
          // Carry on from there, even when Play was pressed before the video had loaded.
          if (!from) return
          if (from < v.duration - Math.min(10, v.duration * 0.05)) seek(from)
          else setFrom(0) // they had reached the end
        }}
        onPlay={() => {
          setPlaying(true)
          setEnded(false)
          played.current = true
          if (!started) onStart?.()
          setStarted(true)
        }}
        onPause={() => {
          setPlaying(false)
          flush.current(false)
        }}
        onEnded={() => {
          flush.current(false)
          setEnded(true)
        }}
        onSeeking={() => {
          cut()
          setEnded(false)
        }}
        onTimeUpdate={tick}
        onVolumeChange={(e) => setMuted(e.currentTarget.muted)}
        onError={() => setFailed(true)}
      >
        <track kind="captions" />
      </video>
      {watermark && started && <span aria-hidden className={`pointer-events-none absolute text-sm text-white/40 ${SPOTS[spot]}`}>{watermark}</span>}
      {!started && (
        <div className="absolute inset-0 flex flex-wrap items-center justify-center gap-3 bg-black/40 p-4">
          <button type="button" aria-label={from ? undefined : `Play ${title}`} className="btn-stage" onClick={toggle}>
            <Icon name="play" /> {from ? `Resume from ${clock(from)}` : size ? `Play, ${size}` : 'Play'}
          </button>
        </div>
      )}
      {ended && end && (
        <div className="absolute inset-0 flex flex-col items-center justify-center overflow-y-auto bg-ink p-5 text-center">
          {end}
          <button type="button" className="mt-3 min-h-11 font-semibold text-white underline-offset-4 hover:underline focus-visible:outline-white" onClick={toggle}>
            Watch again
          </button>
        </div>
      )}
      {started && !(ended && end) && (
        <div className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent px-3 pt-8 pb-1 transition group-focus-within:opacity-100 group-hover:opacity-100 ${playing ? 'opacity-0 pointer-coarse:opacity-100' : ''}`}>
          <div className="relative h-5 rounded has-[:focus-visible]:outline-2">
            <div className="absolute inset-x-0 top-2 h-1.5 overflow-hidden rounded-full bg-white/25">
              {watched.map(([a, b], i) => (
                <span key={i} className="absolute inset-y-0 bg-white/45" style={{ left: share(a), width: share(b - a) }} />
              ))}
              <span className="absolute inset-y-0 left-0 bg-violet" style={{ width: share(time) }} />
            </div>
            <span className="absolute top-1 -ml-1.5 size-3.5 rounded-full bg-white" style={{ left: share(time) }} />
            <input type="range" aria-label="Position" aria-valuetext={`${clock(time)} of ${clock(length)}`} min={0} max={length || 1} step={1} value={time} onChange={(e) => seek(Number(e.target.value))} className="absolute inset-0 w-full cursor-pointer opacity-0" />
          </div>
          <div className="flex items-center gap-1">
            <button type="button" className={button} aria-label={playing ? 'Pause' : 'Play'} onClick={toggle}>
              <Icon name={playing ? 'pause' : 'play'} />
            </button>
            <button type="button" className={`${button} text-xs`} aria-label="Back 10 seconds" onClick={() => seek(time - 10)}>
              −10
            </button>
            <button type="button" className={`${button} text-xs`} aria-label="Forward 10 seconds" onClick={() => seek(time + 10)}>
              +10
            </button>
            <button type="button" className={button} aria-label={muted ? 'Sound on' : 'Sound off'} onClick={mute}>
              <Icon name={muted ? 'mute' : 'sound'} />
            </button>
            <span className="px-1 text-xs whitespace-nowrap tabular-nums">
              {clock(time)} / {clock(length)}
            </span>
            <select aria-label="Speed" value={speed} onChange={(e) => changeSpeed(Number(e.target.value))} className="ml-auto h-9 rounded-lg bg-transparent px-1 hover:bg-white/15">
              {SPEEDS.map((s) => (
                <option key={s} value={s} className="text-ink">
                  {s}×
                </option>
              ))}
            </select>
            {document.pictureInPictureEnabled && (
              <button type="button" className={`${button} max-sm:hidden`} aria-label="Small window" onClick={() => void video.current!.requestPictureInPicture().catch(() => {})}>
                <Icon name="pip" />
              </button>
            )}
            <button type="button" className={button} aria-label="Full screen" onClick={full}>
              <Icon name="full" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
