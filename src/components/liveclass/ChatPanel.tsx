import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { api, messageOf } from '../../lib/api'
import type { ChatMessage } from '../../lib/rtc/protocol'
import type { Room, RoomState } from '../../lib/rtc/room'

const LONGEST = 1000
const time = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

export function ChatPanel({ room, state: { chat, status }, path }: { room: Room; state: RoomState; path: string }) {
  const [text, setText] = useState('')
  const [older, setOlder] = useState<'maybe' | 'loading' | 'none'>('maybe')
  const list = useRef<HTMLDivElement>(null)
  const isAtEnd = useRef(true)
  const newest = chat.at(-1)?.id

  // Follow the conversation, unless the person has scrolled up to read.
  useLayoutEffect(() => {
    if (isAtEnd.current && list.current) list.current.scrollTop = list.current.scrollHeight
  }, [newest])
  const box = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    if (matchMedia('(min-width: 64rem)').matches) box.current?.focus({ preventScroll: true })
  }, [])

  const send = () => {
    if (!text.trim() || status !== 'joined') return
    isAtEnd.current = true
    room.say(text)
    setText('')
  }

  const loadOlder = async () => {
    setOlder('loading')
    try {
      const before = chat.length ? `&before=${chat[0].id}` : ''
      const page = await api.get<{ next: string | null; results: ChatMessage[] }>(`${path}/chat/?page_size=50${before}`)
      isAtEnd.current = false
      room.addChat(page.results)
      setOlder(page.next ? 'maybe' : 'none')
    } catch (error) {
      room.tell(messageOf(error))
      setOlder('maybe')
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        ref={list}
        role="log"
        aria-label="Chat messages"
        tabIndex={0}
        className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4"
        onScroll={(e) => {
          const el = e.currentTarget
          isAtEnd.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40
        }}
      >
        {older === 'none' ? (
          <p className="text-center text-xs text-ink-2">{chat.length ? 'This is the start of the chat.' : 'No messages yet.'}</p>
        ) : (
          <button type="button" className="link mx-auto block text-xs" disabled={older === 'loading'} onClick={() => void loadOlder()}>
            {older === 'loading' ? 'Loading…' : 'Earlier messages'}
          </button>
        )}
        {chat.map((m) => (
          <div key={m.id}>
            <p className="flex items-baseline gap-2 text-xs text-ink-2">
              <span className="truncate font-semibold text-ink">{m.name}{m.role === 'host' && ' (teacher)'}</span>
              <time dateTime={m.at} className="shrink-0">{time(m.at)}</time>
            </p>
            <p className="text-sm break-words whitespace-pre-wrap">{m.text}</p>
          </div>
        ))}
      </div>
      <form
        className="flex items-end gap-2 border-t border-line p-3"
        onSubmit={(e) => {
          e.preventDefault()
          send()
        }}
      >
        <textarea
          ref={box}
          rows={1}
          value={text}
          maxLength={LONGEST}
          aria-label="Message to everyone"
          placeholder="Message to everyone"
          className="input max-h-28 resize-none [field-sizing:content]"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return
            e.preventDefault()
            send()
          }}
        />
        <button type="submit" className="btn-main" disabled={!text.trim() || status !== 'joined'}>Send</button>
      </form>
    </div>
  )
}
