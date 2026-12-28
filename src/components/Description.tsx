import type { ReactNode } from 'react'
import { words } from '../lib/format'
import { RichText } from './RichText'

type Props = {
  text: string
  /** The field holds formatted text from the editor, not plain text. */
  html?: boolean
  /** Already shown above: a first heading that only repeats it is left out. */
  title?: string
  className?: string
}

/** A description, however it was written: formatted, plain, or plain with # headings, - lists and **bold**. */
export function Description({ text, html, title, className = '' }: Props) {
  if (html && /<[a-z]/i.test(text)) return <RichText html={text} className={className} />
  const blocks = read(html ? words(text) : text)
  const first = blocks[0]
  if (first?.kind === 'heading' && first.lines[0].trim() === title?.trim()) blocks.shift()
  if (!blocks.length) return null
  return (
    <div className={`rich ${className}`}>
      {blocks.map((b, i) => {
        if (b.kind === 'heading') return <h3 key={i} className="text-ink">{bold(b.lines[0])}</h3>
        if (b.kind === 'text') return <p key={i} className="whitespace-pre-line">{bold(b.lines.join('\n'))}</p>
        const List = b.kind === 'bullets' ? 'ul' : 'ol'
        return (
          <List key={i}>
            {b.lines.map((line, n) => (
              <li key={n}>{bold(line)}</li>
            ))}
          </List>
        )
      })}
    </div>
  )
}

type Block = { kind: 'heading' | 'bullets' | 'numbers' | 'text'; lines: string[] }

function read(text: string): Block[] {
  const blocks: Block[] = []
  let joined = false
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) {
      joined = false
      continue
    }
    const [kind, words] = lineOf(line)
    const last = blocks.at(-1)
    if (joined && kind !== 'heading' && last?.kind === kind) last.lines.push(words)
    else blocks.push({ kind, lines: [words] })
    joined = true
  }
  return blocks
}

function lineOf(line: string): [Block['kind'], string] {
  const heading = line.match(/^#{1,6}\s+(.+)/)
  if (heading) return ['heading', heading[1]]
  const bullet = line.match(/^\s*[-*•]\s+(.+)/)
  if (bullet) return ['bullets', bullet[1]]
  const number = line.match(/^\s*\d+[.)]\s+(.+)/)
  return number ? ['numbers', number[1]] : ['text', line]
}

const bold = (text: string): ReactNode[] =>
  text.split(/\*\*(.+?)\*\*/).map((part, i) => (i % 2 ? <strong key={i} className="font-medium text-ink">{part}</strong> : part))
