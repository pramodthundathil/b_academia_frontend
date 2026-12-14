import { Form } from '../../components/Form'
import { saved, toast } from '../../components/toast'
import { Details, PageHead } from '../../components/ui'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { api, messageOf, setAccess } from '../../lib/api'
import { signIn, useMe } from '../../lib/session'

export default function ProfilePage() {
  const me = useMe()
  const navigate = useNavigate()
  const [changes, setChanges] = useState(0)
  const others = me.academies.filter((a) => a.id !== me.academy.id)
  const switchTo = async (id: string) => {
    try {
      const { access } = await api.post<{ access: string }>('/auth/switch-academy/', { academy_id: id })
      await signIn(access)
      navigate('/')
    } catch (error) {
      toast(messageOf(error), true)
    }
  }
  return (
    <>
      <PageHead title="Your profile" />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <section className="card space-y-5">
          <Details
            items={[
              ['Name', me.user.full_name],
              ['Email', me.user.email],
              ['Academy', me.academy.name],
              ['Role', me.role.name],
            ]}
          />
          {others.length > 0 && (
            <div>
              <h2 className="mb-2 text-base">Switch academy</h2>
              <div className="flex flex-wrap gap-2">
                {others.map((a) => (
                  <button key={a.id} type="button" className="btn-plain" onClick={() => switchTo(a.id)}>
                    {a.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
        <section className="card">
          <h2 className="mb-4 text-base">Change password</h2>
          <Form<{ current: string; new: string }>
            key={changes}
            fields={[
              { name: 'current', label: 'Current password', type: 'password', required: true, autoComplete: 'current-password' },
              { name: 'new', label: 'New password', type: 'password', required: true, autoComplete: 'new-password', help: 'Your other devices will be signed out.' },
            ]}
            submit="Change password"
            onSubmit={async (data) => {
              const { access } = await api.post<{ access: string }>('/auth/password/change/', data)
              setAccess(access)
              setChanges(changes + 1)
              await saved('Password changed')
            }}
          />
        </section>
      </div>
    </>
  )
}
