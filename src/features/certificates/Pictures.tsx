import { useState } from 'react'
import { act } from '../../components/toast'
import { Loaded, Modal } from '../../components/ui'
import { api, messageOf } from '../../lib/api'
import { useList } from '../../lib/query'
import type { CertificateImage, Page } from '../../lib/types'

export const KINDS = { logo: 'Logo', signature: 'Signature', seal: 'Seal', background: 'Background', picture: 'Picture' }
export type Kind = keyof typeof KINDS

const TIPS: Record<Kind, string> = {
  logo: 'A PNG with a clear background looks best.',
  signature: 'Sign on white paper and take a photo. A PNG with a clear background looks best.',
  seal: 'A PNG with a clear background looks best.',
  background: 'Fills the whole page, behind everything else.',
  picture: 'Any picture or decoration.',
}

/** Choose one of the academy's pictures, or upload a new one. */
export function Pictures({ kind, onChoose, onClose }: { kind: Kind; onChoose: (image: CertificateImage) => void; onClose: () => void }) {
  const [page, setPage] = useState(1)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const path = `/certificate-images/?kind=${kind}&page=${page}`
  const query = useList<Page<CertificateImage>>(path)

  const upload = async (input: HTMLInputElement) => {
    const file = input.files?.[0]
    input.value = ''
    if (!file) return
    setBusy(true)
    setProblem('')
    try {
      const body = new FormData()
      body.append('kind', kind)
      body.append('file', file)
      onChoose(await api.post<CertificateImage>('/certificate-images/', body))
    } catch (error) {
      setProblem(messageOf(error))
      setBusy(false)
    }
  }
  const remove = (id: string) =>
    act(async () => {
      await api.delete(`/certificate-images/${id}/`)
      setPage(1)
    }, 'Picture removed')

  return (
    <Modal title={`Add ${KINDS[kind].toLowerCase()}`} onClose={onClose}>
      <label className="block">
        <span className="mb-1 block font-medium">Upload from this device</span>
        <input type="file" accept=".png,.jpg,.jpeg,.webp" disabled={busy} onChange={(e) => upload(e.currentTarget)} className="input file:mr-3 file:rounded-md file:border-0 file:bg-lilac file:px-3 file:py-1 file:font-medium file:text-link" />
        <span className="mt-1 block text-xs text-ink-2">{busy ? 'Uploading…' : `${TIPS[kind]} PNG, JPG or WebP, up to 5 MB.`}</span>
      </label>
      {problem && (
        <p role="alert" className="mt-2 text-bad">
          {problem}
        </p>
      )}
      <div className="mt-5">
        <Loaded query={query}>
          {(data) =>
            data.count > 0 && (
              <>
                <p className="mb-2 font-medium">Or use one you uploaded before</p>
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {data.results.map((image) => (
                    <li key={image.id} className="rounded-lg border border-line p-2 text-center">
                      <button type="button" className="block w-full" disabled={busy} onClick={() => onChoose(image)}>
                        <img src={image.link} alt={image.file_name} className="h-24 w-full object-contain" />
                        <span className="sr-only">Use this</span>
                      </button>
                      <button type="button" className="mt-1 min-h-8 text-xs font-medium text-bad hover:underline" aria-label={`Remove ${image.file_name}`} onClick={() => remove(image.id)}>
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
                {(data.next || data.previous) && (
                  <nav aria-label="Pages" className="mt-3 flex justify-end gap-2">
                    <button type="button" className="btn-plain" disabled={!data.previous} onClick={() => setPage(page - 1)}>
                      Previous
                    </button>
                    <button type="button" className="btn-plain" disabled={!data.next} onClick={() => setPage(page + 1)}>
                      Next
                    </button>
                  </nav>
                )}
              </>
            )
          }
        </Loaded>
      </div>
    </Modal>
  )
}
