import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { saved } from '../../components/toast'
import { Loading, PageHead } from '../../components/ui'
import { api, messageOf } from '../../lib/api'

type Answer = { connected: string[]; problems: string[] }

/** Facebook sends people back here after they allow access, or refuse it. */
export default function MetaPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const sent = useRef(false) // Facebook's code works one time only
  const code = params.get('code')
  const [problem, setProblem] = useState(code ? '' : 'Facebook was not connected. Access was not allowed.')
  const state = params.get('state')
  useEffect(() => {
    if (!code || sent.current) return
    sent.current = true
    api.post<Answer>('/crm/meta/finish/', { code, state: state ?? '' }).then(
      async ({ connected, problems }) => {
        if (problems.length) setProblem(`Connected: ${connected.join(', ')}. Not connected: ${problems.join(' ')}`)
        else navigate('/crm/integrations', { replace: true })
        await saved(`${connected.join(', ')} connected`)
      },
      (error) => setProblem(messageOf(error)),
    )
  }, [code, state, navigate])
  if (!problem) return <Loading />
  return (
    <>
      <PageHead title="Connect Facebook" />
      <div className="card space-y-4">
        <p role="alert">{problem}</p>
        <Link to="/crm/integrations" className="btn-plain">
          Back to integrations
        </Link>
      </div>
    </>
  )
}
