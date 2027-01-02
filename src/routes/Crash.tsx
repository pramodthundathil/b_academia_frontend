import { AcademyLockup, Logo } from '../components/Brand'
import { store } from '../lib/store'

/** Shown when a screen breaks, or could not be downloaded. */
export function Crash() {
  const me = store.getState().session.me
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
      <div className="mb-4 max-w-full">{me ? <AcademyLockup academy={me.academy} /> : <Logo className="h-9" />}</div>
      <h1 className="text-2xl">This screen did not load</h1>
      <p className="max-w-sm text-ink-2">Check your connection and reload. If it keeps happening, tell your academy what you were doing.</p>
      <div className="flex gap-2">
        <button type="button" className="btn-main" onClick={() => window.location.reload()}>
          Reload
        </button>
        <a href="/" className="btn-plain">
          Go to home
        </a>
      </div>
    </main>
  )
}
