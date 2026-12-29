import { useEffect, useState } from 'react'
import { useParams } from 'react-router'
import { LiveClassroom } from '../../components/liveclass/LiveClassroom'
import { connectToApp, tellApp } from '../../lib/app'

/** A student's classroom inside the mobile app. It fills the screen; the app shows everything around it. */
export default function AppLiveClassPage() {
  const { liveClassId = '' } = useParams()
  const [isSignedIn, setSignedIn] = useState<boolean | null>(null)

  useEffect(() => {
    let isOpen = true
    void connectToApp().then((ok) => isOpen && setSignedIn(ok))
    return () => {
      isOpen = false
    }
  }, [])

  if (isSignedIn === false) return <p className="p-6 text-center">Open this class in the B Academia app, or sign in on the website.</p>
  if (!isSignedIn) return <p role="status" className="p-6 text-center text-ink-2">Opening the class…</p>
  // Always the whole screen, also on tablets, so there is nothing to switch.
  return (
    <div className="[&_button[aria-label$='ull_screen']]:hidden [&>section]:fixed [&>section]:inset-0 [&>section]:h-dvh [&>section]:max-h-none [&>section]:rounded-none">
      <LiveClassroom path={`/learn/live-classes/${liveClassId}`} onClosed={() => {}} inApp={{ onEnd: (reason, message) => tellApp({ type: 'ended', reason, message }) }} />
    </div>
  )
}
