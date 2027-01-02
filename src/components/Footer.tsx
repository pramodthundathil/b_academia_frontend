import { Link } from 'react-router'
import { useMe } from '../lib/session'
import { Logo } from './Brand'

export function Footer({ links }: { links: { label: string; to: string }[] }) {
  const { academy } = useMe()
  return (
    <footer className="border-t border-line bg-white/70">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-8 gap-y-2 px-4 py-2.5 sm:px-6 lg:px-8">
        <p className="min-w-0 text-xs break-words text-ink-2">
          © {new Date().getFullYear()} {academy.name}
        </p>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-ink-2">
          {links.map((l) => (
            <Link key={l.to} to={l.to} className="hover:text-link hover:underline">
              {l.label}
            </Link>
          ))}
        </nav>
        <p className="flex items-center gap-1.5 text-xs text-ink-2">
          Powered by <Logo className="h-4" />
        </p>
      </div>
    </footer>
  )
}
