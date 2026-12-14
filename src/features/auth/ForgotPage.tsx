import { useState } from 'react'
import { Link } from 'react-router'
import { Form } from '../../components/Form'
import { api } from '../../lib/api'
import { AuthTitle } from './AuthLayout'

export default function ForgotPage() {
  const [sent, setSent] = useState(false)
  return (
    <>
      <AuthTitle title={sent ? 'Check your email' : 'Reset your password'}>
        {sent ? 'If that address has an account, a reset link is on its way.' : 'We will email you a link to choose a new one.'}
      </AuthTitle>
      {!sent && (
        <Form<{ email: string }>
          fields={[{ name: 'email', label: 'Email', type: 'email', required: true, autoComplete: 'username' }]}
          submit="Send reset link"
          onSubmit={async (data) => {
            await api.post('/auth/password/forgot/', data)
            setSent(true)
          }}
        />
      )}
      <p className="mt-4 text-center">
        <Link to="/login" className="link">
          Back to sign in
        </Link>
      </p>
    </>
  )
}
