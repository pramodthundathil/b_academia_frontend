import { useEffect, useRef, useState } from 'react'
import type { JitsiConfig } from '../lib/types'
import { Icon } from './icons'

type JitsiApi = {
  addListener: (event: string, cb: () => void) => void
  dispose: () => void
}

type JitsiConstructor = new (domain: string, options: Record<string, unknown>) => JitsiApi

declare global {
  interface Window {
    JitsiMeetExternalAPI?: JitsiConstructor
  }
}

const loaders = new Map<string, Promise<JitsiConstructor>>()

function loadJitsiScript(domain: string): Promise<JitsiConstructor> {
  if (window.JitsiMeetExternalAPI) return Promise.resolve(window.JitsiMeetExternalAPI)
  const existing = loaders.get(domain)
  if (existing) return existing
  const promise = new Promise<JitsiConstructor>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = `https://${domain}/external_api.js`
    script.async = true
    script.onload = () => {
      if (window.JitsiMeetExternalAPI) resolve(window.JitsiMeetExternalAPI)
      else reject(new Error('Jitsi Meet API failed to initialize.'))
    }
    script.onerror = () => reject(new Error('Could not load Jitsi Meet script.'))
    document.head.appendChild(script)
  })
  loaders.set(domain, promise)
  return promise
}

type Props = {
  config: JitsiConfig
  onJoined?: () => void
  onLeft?: () => void
}

/** Embedded Jitsi Meet room using the official IFrame External API. */
export function JitsiRoom({ config, onJoined, onLeft }: Props) {
  const hostRef = useRef<HTMLDivElement>(null)
  const joinedRef = useRef(onJoined)
  const leftRef = useRef(onLeft)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    joinedRef.current = onJoined
    leftRef.current = onLeft
  })

  useEffect(() => {
    let active = true
    let apiInstance: JitsiApi | null = null

    loadJitsiScript(config.domain)
      .then((JitsiMeetExternalAPI) => {
        if (!active || !hostRef.current) return
        setError('')
        setLoading(false)
        apiInstance = new JitsiMeetExternalAPI(config.domain, {
          roomName: config.room_name,
          parentNode: hostRef.current,
          width: '100%',
          height: '100%',
          ...(config.jwt ? { jwt: config.jwt } : {}),
          userInfo: {
            displayName: config.display_name,
            email: config.email,
          },
          configOverwrite: {
            prejoinPageEnabled: false,
            startWithAudioMuted: !config.is_moderator,
          },
          interfaceConfigOverwrite: {
            SHOW_JITSI_WATERMARK: false,
          },
        })
        apiInstance.addListener('videoConferenceJoined', () => joinedRef.current?.())
        apiInstance.addListener('videoConferenceLeft', () => leftRef.current?.())
        apiInstance.addListener('readyToClose', () => leftRef.current?.())
      })
      .catch((err: unknown) => {
        if (!active) return
        setLoading(false)
        setError(err instanceof Error ? err.message : 'Unable to load Jitsi Meet.')
      })

    return () => {
      active = false
      apiInstance?.dispose()
    }
  }, [config.domain, config.room_name, config.jwt, config.display_name, config.email, config.is_moderator])

  return (
    <div className="overflow-hidden rounded-card border border-line bg-ink">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-ink px-4 py-2 text-xs text-white/85">
        <span className="flex items-center gap-2">
          <span className="size-2 rounded-full bg-ok" />
          Live video room ({config.domain})
        </span>
        <a href={config.meeting_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-white underline hover:text-lilac">
          <Icon name="link" className="size-3.5" /> Open in new tab
        </a>
      </div>
      {error ? (
        <div className="flex min-h-80 flex-col items-center justify-center gap-3 p-6 text-center text-white">
          <p>{error}</p>
          <a href={config.meeting_url} target="_blank" rel="noreferrer" className="btn-main">
            Open Jitsi Meet in new tab
          </a>
        </div>
      ) : (
        <div className="relative h-[65vh] min-h-[26rem] w-full">
          {loading && (
            <div className="absolute inset-0 flex items-center justify-center text-sm text-white/80">
              Connecting to Jitsi Meet…
            </div>
          )}
          <div ref={hostRef} className="h-full w-full" />
        </div>
      )}
    </div>
  )
}
