import { useState } from 'react'
import { Link } from 'react-router'
import { Avatar } from '../../components/Brand'
import { Form } from '../../components/Form'
import { Icon } from '../../components/icons'
import { api, messageOf } from '../../lib/api'
import { signIn } from '../../lib/session'
import type { AcademyOption } from '../../lib/types'
import { AuthTitle } from './AuthLayout'

type Answer = { access: string } | { requires_academy_selection: true; selection_token: string; academies: AcademyOption[] }
type Choice = Extract<Answer, { selection_token: string }>

export function LoginPage() {
  const [choice, setChoice] = useState<Choice | null>(null)
  if (choice) return <ChooseAcademy choice={choice} onBack={() => setChoice(null)} />
  return (
    <>
      <AuthTitle title="Welcome back">Academies, trainers and students all sign in here.</AuthTitle>
      <Form<{ email: string; password: string }>
        fields={[
          { name: 'email', label: 'Email', type: 'email', required: true, autoComplete: 'username' },
          { name: 'password', label: 'Password', type: 'password', required: true, autoComplete: 'current-password' },
        ]}
        submit="Sign in"
        onSubmit={async (data) => {
          const answer = await api.post<Answer>('/auth/login/', data)
          if ('access' in answer) await signIn(answer.access)
          else setChoice(answer)
        }}
      />
      <p className="mt-5 text-center">
        <Link to="/forgot" className="link">
          Forgot your password?
        </Link>
      </p>
    </>
  )
}

function ChooseAcademy({ choice, onBack }: { choice: Choice; onBack: () => void }) {
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const choose = async (id: string) => {
    setBusy(true)
    try {
      const { access } = await api.post<{ access: string }>('/auth/select-academy/', {
        selection_token: choice.selection_token,
        academy_id: id,
      })
      await signIn(access)
    } catch (error) {
      setProblem(messageOf(error))
      setBusy(false)
    }
  }
  return (
    <>
      <AuthTitle title="Choose an academy">You belong to more than one. You can switch later from your profile.</AuthTitle>
      <ul className="space-y-2">
        {choice.academies.map((a) => (
          <li key={a.id}>
            <button type="button" disabled={busy} className="card-link flex w-full items-center gap-3 p-4 text-left" onClick={() => choose(a.id)}>
              <Avatar name={a.name} />
              <span className="min-w-0 flex-1">
                <span className="block font-medium break-words">{a.name}</span>
                <span className="text-ink-2">{a.role}</span>
              </span>
              <Icon name="next" className="size-5 text-ink-2" />
            </button>
          </li>
        ))}
      </ul>
      {problem && <p role="alert" className="mt-3 text-bad">{problem}</p>}
      <button type="button" className="link mt-4" onClick={onBack}>
        Use a different account
      </button>
    </>
  )
}
