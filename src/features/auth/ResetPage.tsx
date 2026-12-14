import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { Form } from '../../components/Form'
import { api } from '../../lib/api'
import { AuthTitle } from './AuthLayout'

export default function ResetPage() {
  const { uid, token } = useParams()
  const [done, setDone] = useState(false)
  if (done) {
    return (
      <>
        <AuthTitle title="Password changed">Sign in with your new password.</AuthTitle>
        <Link to="/login" className="btn-main w-full">
          Sign in
        </Link>
      </>
    )
  }
  return (
    <>
      <AuthTitle title="Choose a new password" />
      <Form<{ password: string }>
        fields={[{ name: 'password', label: 'New password', type: 'password', required: true, autoComplete: 'new-password' }]}
        submit="Change password"
        onSubmit={async ({ password }) => {
          await api.post('/auth/password/reset/', { uid, token, password })
          setDone(true)
        }}
      />
    </>
  )
}
