import type { ReactNode } from 'react'
import { useState } from 'react'
import { Icon } from '../../components/icons'
import { Player } from '../../components/Player'
import { fileSize } from '../../lib/format'
import { useFileText } from '../../lib/query'
import type { Material } from '../../lib/types'

type Props<T> = {
  materials: T[]
  /** Shown beside the title, for example whether it must be read. */
  note?: (m: T) => ReactNode
  tools?: (m: T) => ReactNode
  /** Called when someone opens or downloads a file. */
  onOpen?: (m: T) => void
}

const ICONS = { recording: 'video', reference: 'file', link: 'link' } as const

/** Recordings, files and links, opened inside the page where possible. */
export function FileList<T extends Material>({ materials, note, tools, onOpen }: Props<T>) {
  const [openId, setOpenId] = useState('')
  return (
    <ul className="divide-y divide-line">
      {materials.map((m) => {
        const open = openId === m.id
        return (
          <li key={m.id} className="py-3">
            <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
              <div className="flex min-w-0 gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-lilac text-link">
                  <Icon name={ICONS[m.kind]} />
                </span>
                <div className="min-w-0 break-words">
                  <p className="font-medium">
                    {m.title} {m.size > 0 && <span className="font-normal text-ink-2">{fileSize(m.size)}</span>} {note?.(m)}
                  </p>
                  {m.description && <p className="whitespace-pre-line text-ink-2">{m.description}</p>}
                </div>
              </div>
              <span className="flex flex-wrap items-center gap-4 py-1.5">
                {m.kind === 'link' ? (
                  <a href={m.link} target="_blank" rel="noreferrer" className="link" onClick={() => onOpen?.(m)}>
                    Open link
                  </a>
                ) : (
                  <>
                    {m.view && (
                      <button
                        type="button"
                        className="link"
                        aria-expanded={open}
                        onClick={() => {
                          setOpenId(open ? '' : m.id)
                          if (!open) onOpen?.(m)
                        }}
                      >
                        {open ? 'Close' : m.view === 'video' ? 'Watch' : m.view === 'audio' ? 'Listen' : 'Read'}
                      </button>
                    )}
                    {m.kind !== 'recording' && (
                      <a href={`${m.link}?download`} className="link" onClick={() => onOpen?.(m)}>
                        Download
                      </a>
                    )}
                  </>
                )}
                {tools?.(m)}
              </span>
            </div>
            {open && <Reader material={m} />}
          </li>
        )
      })}
    </ul>
  )
}

/** Keeps its first address, so refreshing the page's data never reloads the file. */
function Reader({ material: m }: { material: Material }) {
  const [address] = useState(m.link)
  return (
    <div className="mt-3">
      {m.view === 'video' && <Player src={address} title={m.title} />}
      {m.view === 'pdf' && <iframe src={address} title={m.title} className="h-[75vh] w-full rounded-lg border border-line" />}
      {m.view === 'image' && <img src={address} alt={m.title} className="max-h-[75vh] max-w-full rounded-lg" />}
      {m.view === 'audio' && <audio controls src={address} className="w-full" />}
      {m.view === 'text' && <TextFile address={address} id={m.id} size={m.size} />}
      {m.view === 'pdf' && (
        <a href={address} target="_blank" rel="noreferrer" className="link mt-2 inline-block">
          Open in a new tab
        </a>
      )}
    </div>
  )
}

const TOO_LONG = 1024 * 1024

function TextFile({ address, id, size }: { address: string; id: string; size: number }) {
  const { data, isPending, error } = useFileText(id, address, size <= TOO_LONG)
  if (size > TOO_LONG) return <p className="text-ink-2">This file is too long to show here. Download it instead.</p>
  if (error) return <p role="alert" className="text-bad">Could not open the file. Reload the page and try again.</p>
  if (isPending) return <p className="text-ink-2">Loading…</p>
  return <pre className="max-h-[75vh] overflow-auto rounded-lg bg-ink p-4 text-[13px] leading-relaxed text-white">{data}</pre>
}
