import { useState } from 'react'
import { DataList } from '../../components/DataList'
import type { Field } from '../../components/Form'
import { FormModal } from '../../components/Form'
import { Icon } from '../../components/icons'
import { useApi } from '../../lib/query'
import { copyText, saved, toast } from '../../components/toast'
import { Badge, PageHead, Panel } from '../../components/ui'
import { api, messageOf } from '../../lib/api'
import { when } from '../../lib/format'
import type { LeadIntegration } from '../../lib/types'
import { agentChoice, nameIn, SOURCES } from './options'

const addressOf = (i: LeadIntegration) => window.location.origin + i.path

const FORM = `<form method="post" action="YOUR ADDRESS">
  <input name="name" required>
  <input name="phone" required>
  <input name="email" type="email">
  <textarea name="message"></textarea>
  <button>Send</button>
</form>`

type Open = { what: 'edit' | 'renew' | 'delete'; item: LeadIntegration } | 'new' | null

export default function IntegrationsPage() {
  const [open, setOpen] = useState<Open>(null)
  const close = () => setOpen(null)
  const ready = useApi<{ ready: boolean }>('/crm/meta/').data?.ready
  return (
    <>
      <PageHead title="Integrations" note="Leads from your website and ads arrive here by themselves.">
        {ready && <ConnectFacebook />}
        <button type="button" className="btn-main" onClick={() => setOpen('new')}>
          <Icon name="plus" /> Add integration
        </button>
      </PageHead>
      <DataList<LeadIntegration>
        url="/lead-integrations/"
        columns={[
          {
            head: 'Name',
            cell: (i) => (
              <>
                <span className="font-medium">{i.name}</span>
                <p className="text-xs text-ink-2">{i.page_id ? 'Facebook Page, with its Instagram ads' : nameIn(SOURCES, i.source)}</p>
                {i.problem && <p className="mt-1 text-xs text-bad">{i.problem}</p>}
              </>
            ),
          },
          {
            head: 'Address',
            cell: (i) => i.page_id ? 'Connected to Facebook' : (
              <span className="flex max-w-xs items-center gap-3">
                <code className="min-w-0 truncate rounded bg-canvas px-1 text-xs">{addressOf(i)}</code>
                <button type="button" className="link" aria-label={`Copy the address of ${i.name}`} onClick={() => copyText(addressOf(i), 'Address copied')}>
                  Copy
                </button>
              </span>
            ),
          },
          { head: 'Leads go to', cell: (i) => i.assign_to_name || 'Nobody yet' },
          {
            head: 'Received',
            cell: (i) => (
              <>
                {i.received}
                {i.last_received_at && <p className="text-xs text-ink-2">Last {when(i.last_received_at)}</p>}
              </>
            ),
          },
          { head: 'Status', cell: (i) => (i.problem ? <Badge value="expired">Problem</Badge> : i.is_active ? <Badge value="active">On</Badge> : <Badge value="ended">Off</Badge>) },
          {
            head: 'Actions',
            right: true,
            cell: (i) => (
              <span className="inline-flex flex-wrap gap-4">
                <button type="button" className="link" onClick={() => setOpen({ what: 'edit', item: i })}>
                  Edit
                </button>
                {!i.page_id && (
                  <button type="button" className="link" onClick={() => setOpen({ what: 'renew', item: i })}>
                    New address
                  </button>
                )}
                <button type="button" className="font-medium text-bad hover:underline" onClick={() => setOpen({ what: 'delete', item: i })}>
                  Delete
                </button>
              </span>
            ),
          },
        ]}
        empty="Nothing connected yet."
      />

      <Panel title="How to connect" icon="link" className="mt-6">
        <div className="space-y-4 p-5">
          <p>
            <strong>Your website.</strong> Add an integration, then send your form to its address:
          </p>
          <pre className="overflow-x-auto rounded-xl bg-canvas p-4 text-xs">{FORM}</pre>
          <p>
            <strong>Facebook and Instagram lead ads.</strong>{' '}
            {ready
              ? 'Press Connect Facebook, sign in as someone who manages your Page, and choose the Page. New leads from its forms then arrive by themselves, with the answers to your questions.'
              : 'Connecting directly is not set up on this server yet. Please contact B Academia, or use a connecting service as below.'}
          </p>
          <p>
            <strong>Google ads and others.</strong> Use a connecting service such as Zapier, Make or Pabbly. Choose your lead form as the
            trigger and “Webhook, POST” as the action, with this address. Send the fields name, phone, email, course, message and id.
          </p>
          <p className="text-ink-2">
            Each lead needs a phone number or an email. Someone who is an open lead already is not added twice; the new enquiry goes into their history. The
            address can only add leads to your academy. It cannot read them.
          </p>
        </div>
      </Panel>

      {open === 'new' && <IntegrationForm onClose={close} />}
      {open && open !== 'new' && open.what === 'edit' && <IntegrationForm item={open.item} onClose={close} />}
      {open && open !== 'new' && open.what === 'renew' && (
        <FormModal
          title={`New address for ${open.item.name}?`}
          submit="Make a new address"
          danger
          fields={[]}
          onClose={close}
          onSubmit={async () => {
            await api.post(`/lead-integrations/${open.item.id}/renew/`)
            close()
            await saved('New address made')
          }}
        >
          <p>The old address stops working at once. Put the new one wherever you used it.</p>
        </FormModal>
      )}
      {open && open !== 'new' && open.what === 'delete' && (
        <FormModal
          title={`Delete ${open.item.name}?`}
          submit="Delete"
          danger
          fields={[]}
          onClose={close}
          onSubmit={async () => {
            await api.delete(`/lead-integrations/${open.item.id}/`)
            close()
            await saved('Integration deleted')
          }}
        >
          <p>{open.item.page_id ? 'New leads from this Page stop arriving at once.' : 'Its address stops working at once.'} The leads it brought stay.</p>
        </FormModal>
      )}
    </>
  )
}

function ConnectFacebook() {
  const [busy, setBusy] = useState(false)
  const go = async () => {
    setBusy(true)
    try {
      const { url } = await api.post<{ url: string }>('/crm/meta/')
      window.location.assign(url)
    } catch (error) {
      toast(messageOf(error), true)
      setBusy(false)
    }
  }
  return (
    <button type="button" className="btn-plain" disabled={busy} onClick={go}>
      <Icon name="link" /> Connect Facebook
    </button>
  )
}

function IntegrationForm({ item, onClose }: { item?: LeadIntegration; onClose: () => void }) {
  return (
    <FormModal
      title={item ? `Edit ${item.name}` : 'Add integration'}
      submit="Save"
      onClose={onClose}
      values={item ? { name: item.name, source: item.source, assign_to: item.assign_to ?? '', is_active: item.is_active } : { source: 'website', is_active: true }}
      fields={[
        { name: 'name', label: 'Name', required: true, help: 'For example: Website contact form.' },
        // Facebook itself says whether a lead came from Facebook or Instagram.
        ...(item?.page_id ? [] : [{ name: 'source', label: 'Where its leads come from', type: 'select', required: true, options: SOURCES } satisfies Field]),
        { name: 'assign_to', label: 'Give its leads to', type: 'picker', source: '/lead-agents/', option: agentChoice, shown: item?.assign_to_name || undefined, none: 'Nobody yet' },
        { name: 'is_active', label: 'Receive leads', type: 'checkbox' },
      ]}
      onSubmit={async (data) => {
        await (item ? api.patch(`/lead-integrations/${item.id}/`, data) : api.post('/lead-integrations/', data))
        onClose()
        await saved('Integration saved')
      }}
    />
  )
}
