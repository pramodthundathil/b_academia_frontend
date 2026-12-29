import { Link, useParams, useSearchParams } from 'react-router'
import { DataList } from '../../components/DataList'
import { Icon } from '../../components/icons'
import { classKind, KindLabel } from '../../components/Kind'
import { Badge, PageHead } from '../../components/ui'
import { liveMark, when } from '../../lib/format'
import type { MyLiveClass } from '../../lib/types'

export default function LearnLiveClassesPage() {
  const { id = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const past = params.get('tab') === 'history'
  return (
    <>
      <PageHead
        title="Live classes"
        note="You can join live classes and watch recordings for lessons that are open or completed."
      />
      <div role="group" aria-label="Which classes" className="pills mb-5 w-fit">
        <button type="button" aria-current={past ? undefined : 'true'} className="pill" onClick={() => setParams({})}>
          Live and upcoming
        </button>
        <button type="button" aria-current={past ? 'true' : undefined} className="pill" onClick={() => setParams({ tab: 'history' })}>
          History
        </button>
      </div>
      <DataList<MyLiveClass>
        key={String(past)}
        fixed={{ show: past ? 'history' : 'upcoming' }}
        url={`/learn/courses/${id}/live-classes/`}
        card={(lc) => <LiveClassCard liveClass={lc} courseId={id} />}
        empty={past ? 'No classes have ended yet. Recordings will appear here.' : 'No live classes are coming up. Past classes are under History.'}
      />
    </>
  )
}

function LiveClassCard({ liveClass: lc, courseId }: { liveClass: MyLiveClass; courseId: string }) {
  const to = `/learn/${courseId}/live/${lc.id}`
  return (
    <article className={`card flex flex-col ${liveMark(lc.status) || (lc.is_locked ? 'bg-neutral-bg/70' : '')}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <KindLabel kind={classKind(lc)} />
          <p className="text-xs text-ink-2">
            {lc.subject_title} · {lc.lesson_title}
            {lc.topic_title ? ` · ${lc.topic_title}` : ''}
          </p>
          <h2 className="mt-1 text-base break-words">{lc.title}</h2>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          {classKind(lc) === 'live' && <Badge value={lc.status} />}
          {lc.is_locked && (
            <span className="inline-flex items-center gap-1 rounded-full bg-neutral-bg px-2.5 py-1 text-xs font-medium text-ink-2">
              <Icon name="lock" className="size-3.5" /> Closed
            </span>
          )}
        </div>
      </div>

      <p className="mt-2 flex items-center gap-1.5 text-sm text-ink-2">
        <Icon name="clock" className="size-4" />
        {when(lc.scheduled_at)} ({lc.duration_minutes} min)
      </p>

      {lc.is_locked ? (
        <p className="mt-3 flex items-start gap-2 rounded-xl border border-line bg-white p-3 text-xs text-ink-2">
          <Icon name="lock" className="mt-0.5 size-4 shrink-0" />
          <span>{lc.lock_reason || 'This lesson is locked for you right now.'}</span>
        </p>
      ) : (
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-4">
          {lc.attendance && (
            <span className="text-xs text-ink-2">
              Attendance: <strong className="text-ink">{lc.attendance.status.replace('_', ' ')}</strong>
            </span>
          )}
          {(lc.recording || lc.status === 'live' || lc.status === 'scheduled') && <Link to={to} className={`ml-auto ${lc.can_join ? 'btn-main' : 'btn-plain'}`}>
            {lc.can_join ? (
              <>
                <Icon name="video" className="size-4" /> Join live class
              </>
            ) : lc.recording ? (
              <>
                <Icon name="play" className="size-4" /> Watch recording
              </>
            ) : (
              'View details'
            )}
          </Link>}
        </div>
      )}
    </article>
  )
}
