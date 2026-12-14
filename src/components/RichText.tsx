import { lazy, Suspense } from 'react'

export type EditorProps = {
  id?: string
  /** Read out by screen readers. */
  label: string
  value: string
  onChange: (html: string) => void
  /** Fewer buttons, for questions and answers. */
  small?: boolean
  disabled?: boolean
}

const CkEditor = lazy(() => import('./CkEditor'))

export function RichTextEditor(props: EditorProps) {
  return (
    <Suspense fallback={<div role="status" aria-label="Loading the editor" className="h-40 animate-pulse rounded-lg border border-line bg-canvas" />}>
      <CkEditor {...props} />
    </Suspense>
  )
}

/** Shows formatted text. The server cleans it before saving, so it is safe to show as it is. */
export function RichText({ html, className = '' }: { html: string; className?: string }) {
  if (!html) return null
  return <div className={`rich ${className}`} dangerouslySetInnerHTML={{ __html: html }} />
}
