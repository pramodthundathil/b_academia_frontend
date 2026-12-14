import { Link } from 'react-router'
import { Logo } from './Brand'

export function Footer({ links }: { links: { label: string; to: string }[] }) {
  return (
    <footer className="border-t border-line bg-white/70">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-8 gap-y-2 px-4 py-2.5 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Logo className="h-5" />
          <p className="text-xs text-ink-2">Academy management by ByteBoot</p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-ink-2">
          {links.map((l) => (
            <Link key={l.to} to={l.to} className="hover:text-link hover:underline">
              {l.label}
            </Link>
          ))}
        </nav>
        <p className="text-xs text-ink-2">© {new Date().getFullYear()} ByteBoot. All rights reserved.</p>
      </div>
    </footer>
  )
}
