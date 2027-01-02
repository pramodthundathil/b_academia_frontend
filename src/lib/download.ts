import { api } from './api'

/** A file for a spreadsheet that the server wrote: its name and its text. */
export async function download(path: string) {
  const { name, text } = await api.get<{ name: string; text: string }>(path)
  // The mark at the start makes Excel read it as UTF-8.
  const href = URL.createObjectURL(new Blob(['\ufeff', text], { type: 'text/csv;charset=utf-8' }))
  const link = Object.assign(document.createElement('a'), { href, download: name })
  link.click()
  setTimeout(() => URL.revokeObjectURL(href), 10_000)
}
