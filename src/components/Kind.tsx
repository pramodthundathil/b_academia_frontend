import type { LiveClassStatus, Material } from '../lib/types'
import type { IconName } from './icons'
import { Icon } from './icons'

/** One name, icon and colour for each thing a student can open, the same on every page. */
const KINDS = {
  live: { name: 'Live class', icon: 'video', text: 'text-ok', tile: 'bg-ok-bg text-ok' },
  recording: { name: 'Recording', icon: 'play', text: 'text-warn', tile: 'bg-warn-bg text-warn' },
  video: { name: 'Video', icon: 'play', text: 'text-link', tile: 'bg-lilac text-link' },
  book: { name: 'Book', icon: 'book', text: 'text-ink-2', tile: 'bg-lilac text-link' },
  file: { name: 'File', icon: 'file', text: 'text-ink-2', tile: 'bg-lilac text-link' },
  lesson: { name: 'Lesson', icon: 'layers', text: 'text-link', tile: 'bg-lilac text-link' },
  assignment: { name: 'Assignment', icon: 'pencil', text: 'text-[#a02c4a]', tile: 'bg-[#ffe9ee] text-[#a02c4a]' },
  exam: { name: 'Exam', icon: 'exam', text: 'text-[#1b4f91]', tile: 'bg-[#e4eefb] text-[#1b4f91]' },
  link: { name: 'Link', icon: 'link', text: 'text-ink-2', tile: 'bg-lilac text-link' },
} as const satisfies Record<string, { name: string; icon: IconName; text: string; tile: string }>

export type Kind = keyof typeof KINDS

/** A class that has its recording is shown as the recording, and as nothing else. */
export const classKind = (lc: { status: LiveClassStatus; recording: unknown }): Kind => (lc.status === 'ended' && lc.recording ? 'recording' : 'live')

export const materialKind = (m: Material): Kind => (m.kind === 'recording' ? 'video' : m.kind === 'link' ? 'link' : m.view === 'pdf' ? 'book' : 'file')

export function KindTile({ kind, small }: { kind: Kind; small?: boolean }) {
  return (
    <span aria-hidden className={`flex shrink-0 items-center justify-center rounded-lg ${small ? 'size-7' : 'size-9'} ${KINDS[kind].tile}`}>
      <Icon name={KINDS[kind].icon} className={small ? 'size-4' : undefined} />
    </span>
  )
}

/** The small word above a title. */
export function KindLabel({ kind }: { kind: Kind }) {
  return <span className={`block text-xs font-medium ${KINDS[kind].text}`}>{KINDS[kind].name}</span>
}
