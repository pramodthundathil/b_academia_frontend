import { useState } from 'react'
import { FormModal } from '../../components/Form'
import { saved } from '../../components/toast'
import { api } from '../../lib/api'
import { useCan } from '../../lib/session'
import type { Material } from '../../lib/types'
import { STATUSES } from '../books/options'
import { BookFiles } from '../books/parts'

const videoChoice = (v: Material) => ({ value: v.id, label: v.title })

/** Edit and delete, for whoever uploaded it or may delete any material. */
export function MaterialTools({ material: m, videos = [] }: { material: Material; videos?: Material[] }) {
  const can = useCan()
  const [open, setOpen] = useState<'edit' | 'files' | 'delete' | null>(null)
  if (!can('material.upload') || !(m.mine || can('material.delete'))) return null
  const url = `/materials/${m.id}/`
  const close = () => setOpen(null)
  return (
    <span className="inline-flex flex-wrap justify-end gap-x-4 gap-y-1">
      <button type="button" className="link" aria-label={`Edit ${m.title}`} onClick={() => setOpen('edit')}>
        Edit
      </button>
      {m.view === 'pdf' && (
        <button type="button" className="link whitespace-nowrap" aria-label={`File and cover of ${m.title}`} onClick={() => setOpen('files')}>
          File and cover
        </button>
      )}
      <button type="button" className="font-medium text-bad hover:underline" aria-label={`Delete ${m.title}`} onClick={() => setOpen('delete')}>
        Delete
      </button>
      {open === 'edit' && (
        <FormModal
          title="Edit details"
          submit="Save"
          onClose={close}
          values={{ title: m.title, description: m.description, is_required: m.is_required, status: m.status, related_video: m.related_video ?? '' }}
          fields={[
            { name: 'title', label: 'Name', required: true },
            { name: 'description', label: 'Description', type: 'textarea' },
            ...(m.kind !== 'recording' ? [{ name: 'status', label: 'Status', type: 'select' as const, required: true, options: STATUSES, help: 'Students see only what is published.' }] : []),
            ...(m.kind !== 'recording' && videos.length
              ? [{ name: 'related_video', label: 'Goes with this video', type: 'picker' as const, source: `/materials/?topic=${m.topic_id}&kind=recording`, option: videoChoice, shown: videos.find((v) => v.id === m.related_video)?.title, none: 'No video' }]
              : []),
            ...(m.topic_id
              ? [{ name: 'is_required', label: m.kind === 'recording' ? 'Students must watch this to complete the topic' : 'Students must open this to complete the topic', type: 'checkbox' as const }]
              : []),
          ]}
          onSubmit={async (data) => {
            await api.patch(url, 'related_video' in data ? { ...data, related_video: data.related_video || null } : data)
            close()
            await saved('Saved')
          }}
        />
      )}
      {open === 'files' && <BookFiles book={m} onClose={close} />}
      {open === 'delete' && (
        <FormModal
          title={`Delete ${m.title}?`}
          submit="Delete"
          danger
          fields={[]}
          onClose={close}
          onSubmit={async () => {
            await api.delete(url)
            close()
            await saved('Deleted')
          }}
        >
          <p>Students will no longer be able to open it. This cannot be undone.</p>
        </FormModal>
      )}
    </span>
  )
}
