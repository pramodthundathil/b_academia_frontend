import { useState } from 'react'
import { api, messageOf } from '../lib/api'
import { fileSize } from '../lib/format'
import type { WorkFile } from '../lib/types'
import { Icon } from './icons'

type Props = {
  files: WorkFile[]
  /** Where to send and remove files. Leave out to show them only. */
  url?: string
  /** Sent with each file. */
  about?: Record<string, string>
  onChange?: (files: WorkFile[]) => void
}

const ACCEPT = '.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.odt,.txt,.md,.csv,.zip,.png,.jpg,.jpeg,.gif,.webp,.mp3,.wav,.m4a,.py,.js,.ts,.java,.c,.cpp,.cs,.go,.html,.css,.json,.sql,.ipynb'

/** Files a student hands in. */
export function Attachments({ files, url, about, onChange }: Props) {
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')

  const run = async (work: () => Promise<void>) => {
    setBusy(true)
    setProblem('')
    try {
      await work()
    } catch (error) {
      setProblem(messageOf(error))
    }
    setBusy(false)
  }
  const add = (input: HTMLInputElement) => {
    const chosen = [...(input.files ?? [])]
    input.value = ''
    void run(async () => {
      let now = files
      for (const file of chosen) {
        const body = new FormData()
        for (const [key, value] of Object.entries(about ?? {})) body.append(key, value)
        body.append('file', file)
        now = [...now, await api.post<WorkFile>(url!, body)]
        onChange?.(now)
      }
    })
  }
  const remove = (id: string) =>
    run(async () => {
      await api.delete(`${url}${id}/`)
      onChange?.(files.filter((f) => f.id !== id))
    })

  return (
    <div className="space-y-2">
      {files.length > 0 && (
        <ul className="divide-y divide-line rounded-lg border border-line">
          {files.map((f) => (
            <li key={f.id} className="flex items-center gap-3 px-3 py-2">
              <Icon name="file" className="size-5 text-link" />
              <a href={f.link} target="_blank" rel="noreferrer" className="link min-w-0 flex-1 break-words">
                {f.file_name}
              </a>
              <span className="text-ink-2">{fileSize(f.size)}</span>
              {url && (
                <button type="button" className="text-bad" disabled={busy} aria-label={`Remove ${f.file_name}`} onClick={() => remove(f.id)}>
                  Remove
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {url && (
        <label className="block">
          <span className="sr-only">Add files</span>
          <input type="file" multiple accept={ACCEPT} disabled={busy} onChange={(e) => add(e.currentTarget)} className="input file:mr-3 file:rounded-md file:border-0 file:bg-lilac file:px-3 file:py-1 file:font-medium file:text-link" />
          <span className="mt-1 block text-xs text-ink-2">{busy ? 'Uploading…' : 'PDF, Word, pictures, code and more. Up to 10 files of 25 MB each.'}</span>
        </label>
      )}
      {problem && (
        <p role="alert" className="text-bad">
          {problem}
        </p>
      )}
    </div>
  )
}
