import { useRef, useState } from 'react'
import { Form, FormModal } from '../../components/Form'
import { DataList } from '../../components/DataList'
import { act, saved } from '../../components/toast'
import { Badge, Details, Loaded, PageHead } from '../../components/ui'
import { api } from '../../lib/api'
import { useApi } from '../../lib/query'
import { useCan } from '../../lib/session'
import type { AcademySettings, Branding, Category } from '../../lib/types'

export default function SettingsPage() {
  const can = useCan()
  const academy = useApi<AcademySettings>('/academy/')
  const branding = useApi<Branding>('/academy/branding/')
  return (
    <>
      <PageHead title="Academy settings" />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-4 text-base">Academy and GST details</h2>
          <Loaded query={academy}>
            {({ states, ...values }) =>
              can('academy.update') ? (
                <Form
                  values={values}
                  fields={[
                    { name: 'name', label: 'Academy name', required: true },
                    { name: 'legal_name', label: 'Legal name' },
                    { name: 'gstin', label: 'GSTIN' },
                    { name: 'billing_address', label: 'Billing address', type: 'textarea' },
                    { name: 'state', label: 'State', type: 'select', options: states },
                  ]}
                  submit="Save details"
                  onSubmit={async (data) => {
                    await api.patch('/academy/', data)
                    await saved('Academy details saved')
                  }}
                />
              ) : (
                <Details items={[['Name', values.name], ['Legal name', values.legal_name], ['GSTIN', values.gstin], ['Address', values.billing_address]]} />
              )
            }
          </Loaded>
        </section>
        <section className="card">
          <h2 className="mb-4 text-base">Colours and support contact</h2>
          <Loaded query={branding}>
            {(values) =>
              can('academy.branding_manage') ? (
                <div className="space-y-5">
                  <AcademyLogoField logo={values.logo} />
                  <Form
                    values={values}
                    fields={[
                      { name: 'primary_color', label: 'Main colour', type: 'color', required: true },
                      { name: 'secondary_color', label: 'Second colour', type: 'color', required: true },
                      { name: 'support_email', label: 'Support email', type: 'email' },
                      { name: 'support_phone', label: 'Support phone', type: 'tel' },
                    ]}
                    submit="Save branding"
                    onSubmit={async (data) => {
                      await api.patch('/academy/branding/', data)
                      await saved('Branding saved')
                    }}
                  />
                </div>
              ) : (
                <Details items={[['Support email', values.support_email], ['Support phone', values.support_phone]]} />
              )
            }
          </Loaded>
        </section>
        <section className="card lg:col-span-2">
          <Loaded query={academy}>
            {(values) => (
              <>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base">Razorpay student payments</h2>
                    <p className="text-xs text-ink-2">
                      Students pay course or subject fees directly into this Razorpay account.
                    </p>
                  </div>
                  <Badge value={values.razorpay_configured ? 'active' : 'pending'}>
                    {values.razorpay_configured ? 'Configured' : 'Not configured'}
                  </Badge>
                </div>
                {can('academy.update') ? (
                  <Form<{ razorpay_key_id: string; razorpay_key_secret: string; razorpay_webhook_secret: string }>
                    values={{
                      razorpay_key_id: values.razorpay_key_id ?? '',
                      razorpay_key_secret: '',
                      razorpay_webhook_secret: '',
                    }}
                    fields={[
                      { name: 'razorpay_key_id', label: 'Razorpay Key ID', help: 'Starts with rzp_test_ or rzp_live_.' },
                      {
                        name: 'razorpay_key_secret',
                        label: 'Razorpay Key Secret',
                        type: 'password',
                        help: values.razorpay_configured ? 'Saved. Leave blank to keep the existing secret.' : 'Required to accept Razorpay payments.',
                      },
                      {
                        name: 'razorpay_webhook_secret',
                        label: 'Razorpay Webhook Secret',
                        type: 'password',
                        help: `Optional. Webhook URL: ${window.location.origin}/api/v1/webhooks/razorpay/${values.id}/`,
                      },
                    ]}
                    submit="Save Razorpay settings"
                    onSubmit={async (data) => {
                      const body: Record<string, string> = { razorpay_key_id: (data.razorpay_key_id ?? '').trim() }
                      if (data.razorpay_key_secret) body.razorpay_key_secret = data.razorpay_key_secret
                      if (data.razorpay_webhook_secret) body.razorpay_webhook_secret = data.razorpay_webhook_secret
                      await api.patch('/academy/', body)
                      await saved('Razorpay settings saved')
                    }}
                  />
                ) : (
                  <Details
                    items={[
                      ['Razorpay Key ID', values.razorpay_key_id],
                      ['Status', values.razorpay_configured ? 'Configured' : 'Not configured'],
                    ]}
                  />
                )}
              </>
            )}
          </Loaded>
        </section>
      </div>
      {can('course.view') && <Categories />}
    </>
  )
}

function AcademyLogoField({ logo }: { logo: string }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)

  async function onFileChange(file: File | undefined) {
    if (!file) return
    setBusy(true)
    try {
      const form = new FormData()
      form.append('file', file)
      await api.post('/academy/branding/logo/', form)
      await saved('Academy logo updated')
    } finally {
      setBusy(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  async function onRemove() {
    setBusy(true)
    try {
      await api.delete('/academy/branding/logo/')
      await saved('Academy logo removed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-4 border-b border-line pb-4">
      {logo ? (
        <img src={logo} alt="Academy logo" className="size-14 rounded-lg border border-line bg-canvas object-contain p-1" />
      ) : (
        <div className="flex size-14 items-center justify-center rounded-lg border border-dashed border-line bg-canvas text-xs text-ink-3">
          No logo
        </div>
      )}
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">Academy logo</p>
        <p className="text-xs text-ink-2">The main logo in the academy, trainer and student portals. PNG, JPG, WEBP, or SVG up to 2 MB.</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            className="hidden"
            onChange={(e) => void onFileChange(e.target.files?.[0])}
          />
          <button type="button" className="btn-soft btn-sm" disabled={busy} onClick={() => inputRef.current?.click()}>
            {busy ? 'Uploading…' : logo ? 'Change logo' : 'Upload logo'}
          </button>
          {logo && (
            <button type="button" className="btn-soft btn-sm text-danger" disabled={busy} onClick={() => void onRemove()}>
              Remove
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

function Categories() {
  const can = useCan()
  const [open, setOpen] = useState(false)
  return (
    <section className="mt-6">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg">Course categories</h2>
        {can('course.create') && (
          <button type="button" className="btn-plain" onClick={() => setOpen(true)}>
            Add category
          </button>
        )}
      </div>
      <DataList<Category>
        url="/categories/"
        columns={[
          { head: 'Name', cell: (c) => c.name },
          {
            head: 'Actions',
            right: true,
            cell: (c) =>
              can('course.update') && (
                <button type="button" className="font-medium text-bad hover:underline" onClick={() => act(() => api.delete(`/categories/${c.id}/`), 'Category removed')}>
                  Remove
                </button>
              ),
          },
        ]}
        empty="No categories yet."
      />
      {open && (
        <FormModal
          title="Add category"
          submit="Add"
          fields={[{ name: 'name', label: 'Name', required: true }]}
          onClose={() => setOpen(false)}
          onSubmit={async (data) => {
            await api.post('/categories/', data)
            setOpen(false)
            await saved('Category added')
          }}
        />
      )}
    </section>
  )
}
