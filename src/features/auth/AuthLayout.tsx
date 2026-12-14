import type { ReactNode } from 'react'
import { Outlet } from 'react-router'
import { Logo } from '../../components/Brand'
import type { IconName } from '../../components/icons'
import { Bar, Ring } from '../../components/Progress'
import { Tile } from '../../components/ui'

export function AuthLayout() {
  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-[minmax(0,1.15fr)_minmax(26rem,1fr)]">
      <section className="relative hidden flex-col overflow-hidden bg-linear-to-br from-lilac via-[#f3efff] to-[#ffeef1] px-12 py-10 lg:flex xl:px-16">
        <Logo className="h-10 self-start" />
        <h2 className="mt-10 max-w-lg text-4xl leading-[1.15] tracking-tight xl:text-5xl">Teach, learn and run your academy.</h2>
        <p className="mt-4 max-w-md text-base text-ink-2">Courses, exams, certificates and fees, in one place for everyone.</p>
        <Art />
      </section>
      <div className="flex min-h-screen flex-col">
        <div className="relative overflow-hidden bg-linear-to-r from-lilac to-[#ffeef1] px-6 py-7 lg:hidden">
          <Logo className="relative z-10 h-8" />
          <B className="absolute -top-6 -right-4 h-36 opacity-90" />
        </div>
        <main className="flex flex-1 items-center justify-center px-6 py-10">
          <div className="rise w-full max-w-sm">
            <Outlet />
          </div>
        </main>
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-6 py-4 text-xs text-ink-2 sm:px-10">
          <p>© {new Date().getFullYear()} B Academia by ByteBoot</p>
          <p>Need an account? Ask your academy to invite you.</p>
        </footer>
      </div>
    </div>
  )
}

function B({ className }: { className: string }) {
  return (
    <svg viewBox="22 22 56 56" aria-hidden className={className}>
      <path d="M22 32 32 22h4v56H22z" fill="#4a26d9" />
      <path d="M40 22h22a12 12 0 0 1 0 24H40z" fill="#ff7a93" />
      <path d="M40 50h24a14 14 0 0 1 0 28H40z" fill="#6c47ff" />
    </svg>
  )
}

/** The B, with a part for each portal. */
function Art() {
  return (
    <div className="relative mt-8 min-h-[26rem] flex-1">
      <B className="absolute -right-6 -bottom-24 h-[calc(100%+6rem)] max-h-[44rem] xl:right-4" />
      <div className="absolute inset-0">
        <Card icon="users" title="For academies" className="top-[40%] left-0">
          Students, trainers and fees, all up to date.
        </Card>
        <Card icon="exam" title="For trainers" className="top-[11%] left-[42%]">
          Build lessons, set exams and mark work.
        </Card>
        <Card icon="book" title="For students" className="top-[67%] left-[44%]">
          <span className="flex items-center gap-3">
            <Ring percent={64} label="Example progress" size={48} />
            <span>
              Pick up right where you stopped.
              <span className="mt-2 block">
                <Bar percent={64} label="Example progress" />
              </span>
            </span>
          </span>
        </Card>
      </div>
    </div>
  )
}

function Card({ icon, title, className, children }: { icon: IconName; title: string; className: string; children: ReactNode }) {
  return (
    <div className={`absolute w-72 rounded-card border border-white bg-white p-4 shadow-pop ${className}`}>
      <p className="mb-2 flex items-center gap-3 font-display font-semibold">
        <Tile icon={icon} className="size-9 bg-lilac text-link" /> {title}
      </p>
      <div className="text-ink-2">{children}</div>
    </div>
  )
}

export function AuthTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="mb-7">
      <h1 className="text-[1.75rem]">{title}</h1>
      {children && <p className="mt-2 text-ink-2">{children}</p>}
    </header>
  )
}
