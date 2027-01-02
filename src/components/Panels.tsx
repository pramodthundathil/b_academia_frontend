import { Link } from 'react-router'
import { warm } from '../routes/screens'
import { Icon } from './icons'
import { Menu } from './Menu'
import type { Panel } from './nav'
import { usePanel, usePanels } from './nav'
import { Tile } from './ui'

/** In the top bar of every page: go to another panel. Hidden for people who have only one. */
export function PanelSwitch({ now }: { now: Panel }) {
  const panels = usePanels()
  if (panels.length < 2) return null
  return (
    <Menu
      name={`Panel: ${now.label}. Switch panel`}
      className="btn-plain px-3"
      label={<><Icon name={now.icon} className="size-5 text-link" /><span className="max-sm:sr-only">{now.label}</span></>}
    >
      {panels.map((p) => (
        <Link key={p.id} to={p.home} aria-current={p.id === now.id ? 'true' : undefined} onPointerEnter={() => warm(p.home)} className="flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-canvas aria-[current]:bg-brand-soft">
          <Icon name={p.icon} className="size-5 text-link" />
          <span className="min-w-0 flex-1">
            <span className="block font-medium">{p.label}</span>
            <span className="block text-xs text-ink-2">{p.note}</span>
          </span>
          {p.id === now.id && <Icon name="check" className="size-4 text-link" />}
        </Link>
      ))}
    </Menu>
  )
}

/** On each dashboard: the other panels, one press away. */
export function PanelCards() {
  const now = usePanel()
  const others = usePanels().filter((p) => p.id !== now.id)
  if (others.length === 0) return null
  return (
    <nav aria-label="Other panels" className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {others.map((p) => (
        <Link key={p.id} to={p.home} onPointerEnter={() => warm(p.home)} className="card-link flex items-center gap-4 p-4">
          <Tile icon={p.icon} />
          <span className="min-w-0 flex-1">
            <span className="block font-medium">Go to {p.label}</span>
            <span className="block text-xs text-ink-2">{p.note}</span>
          </span>
          <Icon name="next" className="size-5 text-ink-2" />
        </Link>
      ))}
    </nav>
  )
}
