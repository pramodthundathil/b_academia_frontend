import { Logo } from '../components/Brand'

/** Shown when a screen breaks, or could not be downloaded. */
export function Crash() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
      <Logo className="mb-4 h-9" />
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
