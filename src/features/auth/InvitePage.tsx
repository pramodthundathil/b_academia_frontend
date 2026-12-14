import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { Form } from '../../components/Form'
import { Loaded } from '../../components/ui'
import { api } from '../../lib/api'
import { useApi } from '../../lib/query'
import { AuthTitle } from './AuthLayout'

type Invite = { academy: string; email: string; role: string; needs_password: boolean }

export default function InvitePage() {
  const path = `/auth/invite/${useParams().token}/`
  const query = useApi<Invite>(path)
  const [done, setDone] = useState(false)
  return (
    <Loaded query={query}>
      {(invite) =>
        done ? (
          <>
            <AuthTitle title={`You have joined ${invite.academy}`}>Sign in as {invite.email}.</AuthTitle>
            <Link to="/login" className="btn-main w-full">
              Sign in
            </Link>
          </>
        ) : (
          <>
            <AuthTitle title={`Join ${invite.academy}`}>
              {invite.email} has been invited as {invite.role}.
            </AuthTitle>
            <Form<{ password?: string }>
              fields={
                invite.needs_password
                  ? [{ name: 'password', label: 'Choose a password', type: 'password', required: true, autoComplete: 'new-password', help: 'At least 8 characters.' }]
                  : []
              }
              submit="Accept invite"
              onSubmit={async (data) => {
                await api.post(path, data)
                setDone(true)
              }}
            />
          </>
        )
      }
    </Loaded>
  )
}
