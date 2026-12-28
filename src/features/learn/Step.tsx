import { Link } from 'react-router'
import { Icon } from '../../components/icons'

/** A wide link to the topic or subject before or after this one. */
export function Step({ to, label, title, next }: { to: string; label: string; title: string; next?: boolean }) {
  return (
    <Link to={to} className={`flex items-center gap-3 rounded-xl border border-line px-5 py-4 text-base transition hover:border-link hover:bg-canvas ${next ? 'justify-end text-right sm:col-start-2' : ''}`}>
      {!next && <Icon name="back" className="size-5 text-link" />}
      <span className="min-w-0">
        <span className="block text-xs text-ink-2">{label}</span>
        <span className="block font-medium break-words">{title}</span>
      </span>
      {next && <Icon name="next" className="size-5 text-link" />}
    </Link>
  )
}
