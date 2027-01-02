import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { FormModal } from '../../components/Form'
import { toast } from '../../components/toast'
import { Loading, Panel } from '../../components/ui'
import { api, messageOf } from '../../lib/api'
import { date, when } from '../../lib/format'
import { useApi, usePolled } from '../../lib/query'
import { useCan } from '../../lib/session'
import type { Lead, Page, WhatsApp, WhatsAppMessage, WhatsAppTemplate } from '../../lib/types'
import { fill, joined } from './whatsapp'

const AT_ONCE = 30
const LONGEST = 4096
const STATUS: Record<WhatsAppMessage['status'], string> = { received: '', queued: 'Waiting', sending: 'Sending', sent: 'Sent', delivered: 'Delivered', read: 'Read', failed: 'Not sent' }
const time = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

/** The WhatsApp chat with one lead. */
export function WhatsAppChat({ lead }: { lead: Lead }) {
  const connected = useApi<WhatsApp>('/crm/whatsapp/').data?.connected
  const url = `/leads/${lead.id}/whatsapp/?page_size=${AT_ONCE}`
  const { data, error, refetch } = usePolled<Page<WhatsAppMessage>>(url, 10)
  const { refetch: refetchLead } = useApi<Lead>(`/leads/${lead.id}/`)
  const canSend = useCan()('lead.update') && !!connected
  const [older, setOlder] = useState<WhatsAppMessage[]>([])
  const [pages, setPages] = useState(1)
  const [loading, setLoading] = useState(false)
  const [choosing, setChoosing] = useState(false)
  const list = useRef<HTMLDivElement>(null)
  const isAtEnd = useRef(true)

  const messages = joined(older, data?.results ?? [])
  const newest = messages.at(-1)?.id
  const lastIn = data?.results.find((m) => !m.is_ours)?.id

  // Follow the chat, unless the person has scrolled up to read.
  useLayoutEffect(() => {
    if (isAtEnd.current && list.current) list.current.scrollTop = list.current.scrollHeight
  }, [newest])

  // What is on screen has been read. Their message may also have opened the 24 hours again.
  useEffect(() => {
    if (!lastIn) return
    api.post(`/leads/${lead.id}/whatsapp-read/`).then(refetchLead, () => {})
  }, [lastIn, lead.id, refetchLead])

  const loadOlder = async () => {
    setLoading(true)
    try {
      const page = await api.get<Page<WhatsAppMessage>>(`${url}&page=${pages + 1}`)
      isAtEnd.current = false
      setOlder((old) => joined(page.results, [...old, ...(data?.results ?? [])]))
      setPages(pages + 1)
    } catch (problem) {
      toast(messageOf(problem), true)
    }
    setLoading(false)
  }

  const sent = () => {
    isAtEnd.current = true
    refetch()
    setTimeout(refetch, 2000) // by then it has usually gone out
  }

  return (
    <Panel
      title="WhatsApp"
      icon="chat"
      action={
        canSend && (
          <button type="button" className="btn-plain" onClick={() => setChoosing(true)}>
            Send template
          </button>
        )
      }
    >
      {!data ? (
        error ? <p role="alert" className="p-5 text-bad">{messageOf(error)}</p> : <Loading />
      ) : (
        <div
          ref={list}
          role="log"
          aria-label="WhatsApp messages"
          tabIndex={0}
          className="max-h-[28rem] space-y-3 overflow-y-auto bg-canvas p-5"
          onScroll={(e) => {
            const el = e.currentTarget
            isAtEnd.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40
          }}
        >
          {data.count > messages.length && (
            <p className="text-center">
              <button type="button" className="link" disabled={loading} onClick={loadOlder}>
                {loading ? 'Loading…' : 'Show earlier messages'}
              </button>
            </p>
          )}
          {!messages.length && <p className="py-4 text-center text-ink-2">No messages yet.</p>}
          {messages.map((m, i) => (
            <Fragment key={m.id}>
              {(i === 0 || date(messages[i - 1].created_at) !== date(m.created_at)) && <p className="text-center text-xs text-ink-2">{date(m.created_at)}</p>}
              <Bubble message={m} name={lead.name} />
            </Fragment>
          ))}
        </div>
      )}
      {canSend ? <Write lead={lead} onSent={sent} /> : connected === false && <p className="border-t border-line p-5 text-ink-2">WhatsApp is no longer connected, so this chat can only be read.</p>}
      {choosing && (
        <TemplateForm
          lead={lead}
          onClose={() => setChoosing(false)}
          onSent={() => {
            setChoosing(false)
            sent()
          }}
        />
      )}
    </Panel>
  )
}

function Bubble({ message: m, name }: { message: WhatsAppMessage; name: string }) {
  return (
    <div className={`flex ${m.is_ours ? 'justify-end' : ''}`}>
      <div className={`max-w-[85%] rounded-2xl px-4 py-2 sm:max-w-[70%] ${m.is_ours ? 'bg-lilac' : 'border border-line bg-white'}`}>
        <span className="sr-only">{m.is_ours ? 'You' : name}: </span>
        <p className="break-words whitespace-pre-line">{m.text}</p>
        <p className={`mt-1 text-right text-xs ${m.status === 'failed' ? 'text-bad' : 'text-ink-2'}`}>
          {[m.is_ours && m.by, time(m.created_at), STATUS[m.status]].filter(Boolean).join(' · ')}
        </p>
        {m.error && <p className="mt-1 text-xs text-bad">{m.error}</p>}
      </div>
    </div>
  )
}

function Write({ lead, onSent }: { lead: Lead; onSent: () => void }) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  if (!lead.whatsapp_open_until)
    return (
      <p className="border-t border-line p-5 text-ink-2">
        {lead.name} has not written in the last 24 hours, so WhatsApp allows only a template. Once they answer, you can write freely.
      </p>
    )
  const send = async () => {
    if (!text.trim() || busy) return
    setBusy(true)
    try {
      await api.post(`/leads/${lead.id}/whatsapp/`, { text })
      setText('')
      onSent()
    } catch (error) {
      toast(messageOf(error), true)
    }
    setBusy(false)
  }
  return (
    <form
      className="border-t border-line p-5"
      onSubmit={(e) => {
        e.preventDefault()
        void send()
      }}
    >
      <div className="flex items-end gap-3">
        <textarea
          rows={2}
          maxLength={LONGEST}
          aria-label="Write a WhatsApp message"
          placeholder="Write a message"
          className="input min-w-0 flex-1"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return
            e.preventDefault()
            void send()
          }}
        />
        <button type="submit" className="btn-main" disabled={busy || !text.trim()}>
          Send
        </button>
      </div>
      <p className="mt-2 text-xs text-ink-2">You can write freely until {when(lead.whatsapp_open_until)}.</p>
    </form>
  )
}

const keyOf = (v: WhatsAppTemplate['variables'][number]) => `${v.where}_${v.name}`
const templateChoice = (t: WhatsAppTemplate) => ({ value: t.id, label: t.name, note: t.language })

function TemplateForm({ lead, onClose, onSent }: { lead: Lead; onClose: () => void; onSent: () => void }) {
  const [template, setTemplate] = useState<WhatsAppTemplate | null>(null)
  const [values, setValues] = useState<Record<string, string>>({})
  const blanks = template?.variables ?? []
  return (
    <FormModal<Record<string, string>>
      title={`Send ${lead.name} a template`}
      submit="Send"
      onClose={onClose}
      // The first blank is nearly always their name. It can be changed, and the message is shown below.
      values={{ body_1: lead.name, body_name: lead.name, body_first_name: lead.name.split(' ')[0] }}
      onValues={(now) => {
        if (JSON.stringify(now) !== JSON.stringify(values)) setValues(now)
      }}
      fields={[
        {
          name: 'template',
          label: 'Template',
          type: 'picker',
          required: true,
          source: '/whatsapp-templates/?sendable=1',
          option: templateChoice,
          onPick: (t: WhatsAppTemplate | undefined) => setTemplate(t ?? null),
          help: 'Only the ones WhatsApp has approved for your academy.',
        },
        ...blanks.map((v) => ({ name: keyOf(v), label: `${v.where === 'header' ? 'Heading' : 'Blank'} {{${v.name}}}`, required: true })),
      ]}
      onSubmit={async (data) => {
        await api.post(`/leads/${lead.id}/whatsapp/`, { template: data.template, values: blanks.map((v) => data[keyOf(v)]) })
        onSent()
      }}
    >
      {template && (
        <div aria-label="Message" className="max-h-60 overflow-y-auto rounded-2xl bg-lilac px-4 py-3 break-words whitespace-pre-line">
          {template.header && <p className="mb-1 font-medium">{fill(template.header, 'header', values)}</p>}
          <p>{fill(template.body, 'body', values)}</p>
          {template.footer && <p className="mt-1 text-xs text-ink-2">{template.footer}</p>}
        </div>
      )}
    </FormModal>
  )
}
