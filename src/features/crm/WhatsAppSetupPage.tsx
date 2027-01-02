import { useState } from 'react'
import { DataList } from '../../components/DataList'
import { FormModal } from '../../components/Form'
import { Icon } from '../../components/icons'
import { act, copyText, saved } from '../../components/toast'
import { Badge, Crumb, Details, Loaded, PageHead, Panel } from '../../components/ui'
import { api } from '../../lib/api'
import { when } from '../../lib/format'
import { useApi } from '../../lib/query'
import type { WhatsApp, WhatsAppTemplate } from '../../lib/types'
import { agentChoice } from './options'

const TONE: Record<string, string> = { approved: 'approved', pending: 'pending', rejected: 'declined', paused: 'frozen', disabled: 'expired' }

export default function WhatsAppSetupPage() {
  const query = useApi<WhatsApp>('/crm/whatsapp/')
  const [open, setOpen] = useState<'edit' | 'off' | null>(null)
  const close = () => setOpen(null)
  return (
    <>
      <Crumb to="/crm/whatsapp">WhatsApp</Crumb>
      <Loaded query={query}>
        {(w) => (
          <>
            <PageHead title="WhatsApp set-up" note="Your academy’s own number and templates. No other academy can see or use them.">
              {w.connected && (
                <button type="button" className="btn-plain text-bad" onClick={() => setOpen('off')}>
                  Disconnect
                </button>
              )}
              <button type="button" className={w.connected ? 'btn-plain' : 'btn-main'} onClick={() => setOpen('edit')}>
                {w.connected ? 'Change' : 'Connect WhatsApp'}
              </button>
            </PageHead>
            {w.problem && (
              <p role="alert" className="card mb-6 text-bad">
                {w.problem}
              </p>
            )}
            {w.connected && w.setup ? <Connected whatsapp={w} setup={w.setup} /> : <HowTo />}
            {open === 'edit' && <ConnectForm setup={w.setup} onClose={close} />}
            {open === 'off' && (
              <FormModal
                title={`Disconnect ${w.number}?`}
                submit="Disconnect"
                danger
                fields={[]}
                onClose={close}
                onSubmit={async () => {
                  await api.delete('/crm/whatsapp/')
                  close()
                  await saved('WhatsApp disconnected')
                }}
              >
                <p>Messages stop arriving and nobody can send. The chats so far stay with their leads.</p>
              </FormModal>
            )}
          </>
        )}
      </Loaded>
    </>
  )
}

type Setup = NonNullable<WhatsApp['setup']>

function Connected({ whatsapp: w, setup }: { whatsapp: WhatsApp; setup: Setup }) {
  const [busy, setBusy] = useState(false)
  return (
    <>
      <div className="card mb-6">
        <Details
          items={[
            ['Number', w.number],
            ['Name customers see', w.name],
            ['New chats go to', setup.assign_to_name || 'Nobody yet'],
            ['Phone number ID', setup.phone_number_id],
            ['Business account ID', setup.waba_id],
          ]}
        />
      </div>
      <Panel title="Receive messages" icon="link" className="mb-6">
        <div className="space-y-4 p-5">
          <p>In your Meta app, open WhatsApp, then Configuration. Paste these two there, press Verify and save, and then subscribe to the field “messages”.</p>
          <Copyable label="Callback URL" value={setup.callback_url} />
          <Copyable label="Verify token" value={setup.verify_token} />
        </div>
      </Panel>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <h2 className="flex-1 text-lg">Templates</h2>
        <span className="text-xs text-ink-2">Updated {when(setup.templates_synced_at)}</span>
        <button
          type="button"
          className="btn-plain"
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            await act(() => api.post('/whatsapp-templates/sync/'), 'Templates updated')
            setBusy(false)
          }}
        >
          {busy ? 'Updating…' : 'Update from WhatsApp'}
        </button>
      </div>
      <DataList<WhatsAppTemplate>
        url="/whatsapp-templates/"
        search="Search templates"
        columns={[
          {
            head: 'Template',
            cell: (t) => (
              <>
                <span className="font-medium break-all">{t.name}</span>
                <p className="text-xs text-ink-2">
                  {t.language}, {t.category}
                </p>
              </>
            ),
          },
          { head: 'Message', cell: (t) => <p className="line-clamp-3 max-w-md whitespace-pre-line">{t.body}</p> },
          {
            head: 'Status',
            cell: (t) => (
              <>
                <Badge value={TONE[t.status] ?? 'ended'}>{t.status.replaceAll('_', ' ').replace(/^./, (c) => c.toUpperCase())}</Badge>
                {t.blocked && <p className="mt-1 max-w-52 text-xs text-ink-2">{t.blocked}</p>}
              </>
            ),
          },
        ]}
        empty="No templates yet. Make them in WhatsApp Manager, then press Update from WhatsApp."
      />
    </>
  )
}

function Copyable({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-ink-2">{label}</p>
      <p className="flex items-center gap-3">
        <code className="min-w-0 truncate rounded bg-canvas px-1 text-xs">{value}</code>
        <button type="button" className="link" aria-label={`Copy the ${label}`} onClick={() => copyText(value, `${label} copied`)}>
          Copy
        </button>
      </p>
    </div>
  )
}

function HowTo() {
  return (
    <Panel title="What you need" icon="chat">
      <ol className="list-decimal space-y-3 p-5 pl-10">
        <li>A phone number for your academy. Check in Meta first whether a number you already use in the WhatsApp app can be used.</li>
        <li>At developers.facebook.com, a Business app with WhatsApp added to it, and your number registered there.</li>
        <li>From the app’s WhatsApp page: the Phone number ID and the WhatsApp Business Account ID.</li>
        <li>From Business settings, System users: a permanent access token with whatsapp_business_messaging and whatsapp_business_management.</li>
        <li>From the app’s Basic settings: the App secret.</li>
        <li>Your message templates, made and approved in WhatsApp Manager. WhatsApp requires one to write first, or after 24 hours without an answer.</li>
      </ol>
      <p className="flex gap-2 border-t border-line p-5 text-ink-2">
        <Icon name="alert" className="size-5 shrink-0" /> Write only to people who agreed to get WhatsApp messages from you. Meta charges your academy for messages directly.
      </p>
    </Panel>
  )
}

function ConnectForm({ setup, onClose }: { setup?: Setup; onClose: () => void }) {
  const keep = setup ? 'Leave empty to keep the one you have.' : undefined
  return (
    <FormModal
      title={setup ? 'Change WhatsApp' : 'Connect WhatsApp'}
      submit={setup ? 'Save' : 'Connect'}
      onClose={onClose}
      values={{ phone_number_id: setup?.phone_number_id ?? '', waba_id: setup?.waba_id ?? '', access_token: '', app_secret: '', assign_to: setup?.assign_to ?? '' }}
      fields={[
        { name: 'phone_number_id', label: 'Phone number ID', required: true, help: 'The long number Meta gives it, not the phone number itself.' },
        { name: 'waba_id', label: 'WhatsApp Business Account ID', required: true },
        { name: 'access_token', label: 'Access token', type: 'password', autoComplete: 'off', required: !setup, help: keep },
        { name: 'app_secret', label: 'App secret', type: 'password', autoComplete: 'off', required: !setup, help: keep },
        { name: 'assign_to', label: 'Give new chats to', type: 'picker', source: '/lead-agents/', option: agentChoice, shown: setup?.assign_to_name || undefined, none: 'Nobody yet' },
      ]}
      onSubmit={async (data) => {
        await api.put('/crm/whatsapp/', { ...data, assign_to: data.assign_to || null })
        onClose()
        await saved('WhatsApp connected')
      }}
    />
  )
}
