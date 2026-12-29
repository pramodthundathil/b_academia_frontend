import { useEffect, useState } from 'react'
import { useParams } from 'react-router'
import BookReader from '../../components/book/BookReader'
import { Loaded } from '../../components/ui'
import { api } from '../../lib/api'
import { connectToApp, tellApp } from '../../lib/app'
import { useFresh } from '../../lib/query'
import type { LearnMaterial, ReadingProgress } from '../../lib/types'

/** A student's book inside the mobile app. */
export default function AppBookPage() {
  const { materialId = '' } = useParams()
  const [isSignedIn, setSignedIn] = useState<boolean | null>(null)

  useEffect(() => {
    let isOpen = true
    void connectToApp().then((ok) => isOpen && setSignedIn(ok))
    return () => {
      isOpen = false
    }
  }, [])

  if (isSignedIn === false) return <p className="p-6 text-center">Open this book in the B Academia app, or sign in on the website.</p>
  if (!isSignedIn) return <p role="status" className="p-6 text-center text-ink-2">Opening the book…</p>
  return <Book id={materialId} />
}

function Book({ id }: { id: string }) {
  const query = useFresh<LearnMaterial>(`/learn/materials/${id}/`)
  return (
    <Loaded query={query}>
      {(material) => (
        <BookReader
          material={material}
          inApp
          onClose={() => tellApp({ type: 'close' })}
          onRead={async (update, closing) => {
            const progress = await api.post<ReadingProgress>(`/learn/materials/${id}/read/`, update, closing)
            tellApp({ type: 'read', progress })
            return progress
          }}
        />
      )}
    </Loaded>
  )
}
