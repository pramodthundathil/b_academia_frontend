import type { WhatsAppMessage } from '../../lib/types'

/** A template's words with its blanks filled in. Empty ones stay visible. */
export const fill = (text: string, where: string, values: Record<string, string | undefined>): string =>
  text.replace(/\{\{\s*(\w+)\s*\}\}/g, (blank, name: string) => values[`${where}_${name}`]?.trim() || blank)

/** One list, the oldest first, each message once and as it is in the later list. */
export function joined(older: WhatsAppMessage[], latest: WhatsAppMessage[]): WhatsAppMessage[] {
  const all = new Map([...older, ...latest].map((m) => [m.id, m]))
  return [...all.values()].sort((a, b) => a.created_at.localeCompare(b.created_at))
}
