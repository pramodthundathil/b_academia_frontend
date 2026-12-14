import type { State } from '../lib/types'
import { Icon } from './icons'

export function Bar({ percent, label }: { percent: number; label: string }) {
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="h-2 w-full overflow-hidden rounded-full bg-line">
      <div className={`h-full rounded-full ${percent === 100 ? 'bg-ok' : 'bg-linear-to-r from-violet to-[#8b6bff]'}`} style={{ width: `${percent}%` }} />
    </div>
  )
}

export function Ring({ percent, label, size = 64 }: { percent: number; label: string; size?: number }) {
  const round = 2 * Math.PI * 20
  return (
    <svg role="img" aria-label={`${label}: ${percent}%`} viewBox="0 0 48 48" width={size} height={size} className="shrink-0">
      <circle cx="24" cy="24" r="20" fill="none" strokeWidth="5" className="stroke-line" />
      <circle cx="24" cy="24" r="20" fill="none" strokeWidth="5" strokeLinecap="round" transform="rotate(-90 24 24)" strokeDasharray={round} strokeDashoffset={round * (1 - percent / 100)} className={percent === 100 ? 'stroke-ok' : percent ? 'stroke-violet' : 'stroke-transparent'} />
      <text x="24" y="24" textAnchor="middle" dominantBaseline="central" className="fill-ink text-[11px] font-semibold">
        {percent}%
      </text>
    </svg>
  )
}

const STATES: Record<State, [text: string, style: string]> = {
  locked: ['Locked', 'bg-neutral-bg text-neutral'],
  open: ['Not started', 'bg-lilac text-link'],
  in_progress: ['In progress', 'bg-warn-bg text-warn'],
  completed: ['Completed', 'bg-ok-bg text-ok'],
}

export function StateChip({ state }: { state: State }) {
  const [text, style] = STATES[state]
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap ${style}`}>{text}</span>
}

/** A round marker: the number, a tick or a padlock. */
export function StateMark({ state, number, small }: { state: State; number?: number; small?: boolean }) {
  const [text, style] = STATES[state]
  return (
    <span className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold ${small ? 'size-6 text-xs' : 'size-9'} ${style}`}>
      {state === 'completed' ? <Icon name="check" className="size-4" /> : state === 'locked' ? <Icon name="lock" className="size-4" /> : (number ?? <span className="size-2 rounded-full bg-current" />)}
      <span className="sr-only">{text}</span>
    </span>
  )
}
