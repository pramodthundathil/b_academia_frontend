import { useState } from 'react'
import { Form, FormModal } from '../../components/Form'
import { DataList } from '../../components/DataList'
import { act, saved } from '../../components/toast'
import { Details, Loaded, PageHead } from '../../components/ui'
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
              ) : (
                <Details items={[['Support email', values.support_email], ['Support phone', values.support_phone]]} />
              )
            }
          </Loaded>
        </section>
      </div>
      {can('course.view') && <Categories />}
    </>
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
