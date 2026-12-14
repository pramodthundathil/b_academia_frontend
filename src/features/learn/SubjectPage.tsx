import { useId, useState } from 'react'
import { Link, useParams } from 'react-router'
import { Icon } from '../../components/icons'
import { Bar, Ring, StateChip, StateMark } from '../../components/Progress'
import { RichText } from '../../components/RichText'
import { Badge, Crumb, Empty, Panel } from '../../components/ui'
import { clock, contents, money } from '../../lib/format'
import type { LearnCourse, LearnLesson, LearnSubject, LearnTopic } from '../../lib/types'
import { useCourse } from './LearnLayout'
import { StudentPayButton } from './StudentPayButton'
import { SubjectWork } from './SubjectWork'

type LessonFilter = 'all' | 'remaining' | 'completed'

/** The lessons, learning flow, and assessments of one subject. */
export default function SubjectPage() {
  const { id = '', subjectId = '' } = useParams()
  const course = useCourse()
  const subject = course.subjects.find((s) => s.id === subjectId)

  if (!subject) {
    return (
      <>
        <Crumb to={`/learn/${id}`}>All subjects</Crumb>
        <div className="card mt-3 text-center">
          <p className="font-medium">This subject was not found.</p>
          <Link to={`/learn/${id}`} className="btn-plain mt-4">
            Back to {course.title}
          </Link>
        </div>
      </>
    )
  }

  if (subject.has_access === false) {
    return <LockedSubjectView courseId={id} courseTitle={course.title} subject={subject} />
  }

  return <SubjectDetail key={subject.id} courseId={id} course={course} subject={subject} />
}

function LockedSubjectView({ courseId, courseTitle, subject }: { courseId: string; courseTitle: string; subject: LearnSubject }) {
  return (
    <>
      <Crumb to={`/learn/${courseId}`}>All subjects in {courseTitle}</Crumb>
      <div className="card mt-3 flex flex-col gap-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <Badge value={subject.payment_status ?? 'pending'} />
              <span className="inline-flex items-center gap-1 rounded-full bg-neutral-bg px-2.5 py-0.5 text-xs font-medium text-ink-2">
                <Icon name="lock" className="size-3.5" /> Subject locked
              </span>
            </div>
            <h1 className="text-2xl break-words">{subject.title}</h1>
          </div>
          {subject.subject_access_id && <StudentPayButton subjectAccessId={subject.subject_access_id} amount={subject.amount} />}
        </div>
        {subject.description && <RichText html={subject.description} className="max-w-3xl text-ink-2" />}
        <div className="rounded-xl border border-line bg-canvas p-4 text-sm text-ink-2">
          <p className="font-medium text-ink">How unlocking works</p>
          <p className="mt-1">
            {subject.amount
              ? `Complete payment of ${money(subject.amount)} via Razorpay to unlock all lessons, study materials, assignments, and exams in this subject immediately.`
              : 'Payment is required to unlock the lessons, study materials, and assessments in this subject.'}
          </p>
        </div>
      </div>
    </>
  )
}

function SubjectDetail({ courseId, course, subject }: { courseId: string; course: LearnCourse; subject: LearnSubject }) {
  const id = courseId
  const base = `/learn/${id}/topics`

  const subjectIndex = course.subjects.findIndex((s) => s.id === subject.id)
  const prevSubject = subjectIndex > 0 ? course.subjects[subjectIndex - 1] : null
  const nextSubject = subjectIndex >= 0 && subjectIndex < course.subjects.length - 1 ? course.subjects[subjectIndex + 1] : null

  const lessons = subject.lessons
  const totalTopics = lessons.reduce((sum, l) => sum + l.topics.length, 0)
  const completedTopics = lessons.reduce((sum, l) => sum + l.topics.filter((t) => t.state === 'completed').length, 0)
  const totalMinutes = lessons.reduce((sum, l) => sum + l.topics.reduce((tSum, t) => tSum + (t.minutes || 0), 0), 0)
  const totalVideos = lessons.reduce((sum, l) => sum + l.topics.reduce((tSum, t) => tSum + t.videos, 0), 0)
  const totalFiles = lessons.reduce((sum, l) => sum + l.topics.reduce((tSum, t) => tSum + t.files, 0), 0)

  const isSequential = subject.is_sequential ?? lessons.some((l) => l.state === 'locked')
  const anyStarted = subject.done > 0 || lessons.some((l) => l.state === 'in_progress' || l.state === 'completed' || l.topics.some((t) => t.state === 'in_progress' || t.state === 'completed'))
  const isFirstTime = !anyStarted && lessons.length > 0
  const isAllDone = lessons.length > 0 && subject.percent === 100

  const activeLesson =
    lessons.find((l) => l.state === 'in_progress') ??
    lessons.find((l) => l.state === 'open') ??
    lessons.find((l) => l.state !== 'locked')

  // Pick the most helpful next topic inside this subject.
  const courseNextInSubject =
    course.next && lessons.some((l) => l.state !== 'locked' && l.topics.some((t) => t.id === course.next!.id))
      ? course.next
      : null

  const nextStep = findNextStep(lessons, courseNextInSubject?.id)
  const firstTopic = lessons.find((l) => l.state !== 'locked' && l.topics.length > 0)?.topics[0] ?? null
  const nextLockedLesson = isSequential ? lessons.find((l) => l.state === 'locked') ?? null : null
  const remainingRequired = Math.max(0, subject.total - subject.done)

  // Track which lessons are expanded; start with the active lesson (or Lesson 1 if completed) open.
  const [expanded, setExpanded] = useState<Record<string, boolean>>(() => {
    const initial = activeLesson?.id ?? lessons[0]?.id
    return initial ? { [initial]: true } : {}
  })
  const [filter, setFilter] = useState<LessonFilter>('all')

  const filteredLessons = lessons.filter((l) => {
    if (filter === 'completed') return l.state === 'completed'
    if (filter === 'remaining') return l.state !== 'completed'
    return true
  })

  const allExpanded = filteredLessons.length > 0 && filteredLessons.every((l) => Boolean(expanded[l.id]))

  function toggleLesson(lessonId: string) {
    setExpanded((prev) => ({ ...prev, [lessonId]: !prev[lessonId] }))
  }

  function toggleAll() {
    const target = !allExpanded
    setExpanded((prev) => {
      const next = { ...prev }
      for (const l of filteredLessons) next[l.id] = target
      return next
    })
  }

  function jumpToLesson(lessonTitle: string) {
    const match = lessons.find((l) => l.title === lessonTitle)
    if (!match) return
    setFilter('all')
    setExpanded((prev) => ({ ...prev, [match.id]: true }))
    document.getElementById(`lesson-${match.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const ctaTopic = nextStep?.topic ?? firstTopic
  const ctaLabel = isAllDone
    ? 'Review from start'
    : courseNextInSubject && courseNextInSubject.position > 5
      ? `Resume at ${clock(courseNextInSubject.position)}`
      : isFirstTime
        ? 'Start Lesson 1'
        : 'Continue learning'

  return (
    <div className="space-y-6">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Link to={`/learn/${id}`} className="inline-flex items-center gap-1 font-medium text-ink-2 hover:text-link">
            <Icon name="back" className="size-4" /> {course.title}
          </Link>
          <span aria-hidden="true" className="text-ink-2">/</span>
          <span className="font-medium text-ink">
            Subject {subjectIndex + 1} of {course.subjects.length}
          </span>
        </div>
        {(prevSubject || nextSubject) && (
          <div className="flex items-center gap-2">
            {prevSubject && (
              <Link to={`/learn/${id}/subjects/${prevSubject.id}`} className="btn-plain min-h-9 px-3 text-xs">
                <Icon name="back" className="size-3.5" /> Previous subject
              </Link>
            )}
            {nextSubject && (
              <Link to={`/learn/${id}/subjects/${nextSubject.id}`} className="btn-plain min-h-9 px-3 text-xs">
                Next subject <Icon name="next" className="size-3.5" />
              </Link>
            )}
          </div>
        )}
      </nav>

      {/* Hero Overview Card */}
      <section className="card overflow-hidden p-0">
        <div className="relative overflow-hidden p-6 text-white sm:p-7" style={{ background: 'var(--stage-gradient)' }}>
          <svg viewBox="22 22 56 56" aria-hidden="true" className="pointer-events-none absolute -right-8 -bottom-24 hidden h-80 opacity-15 sm:block">
            <path d="M22 32 32 22h4v56H22zM40 22h22a12 12 0 0 1 0 24H40zM40 50h24a14 14 0 0 1 0 28H40z" fill="#fff" />
          </svg>
          <div className="relative flex flex-wrap items-center gap-5">
            <span className="rounded-full bg-white p-1.5 shadow-pop">
              <Ring percent={subject.percent} label="Subject progress" size={82} />
            </span>
            <div className="min-w-0 flex-1 basis-64">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded-full bg-white/18 px-2.5 py-0.5 text-xs font-medium text-white">
                  {isAllDone ? 'Completed' : anyStarted ? 'In progress' : 'Ready to start'}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-medium text-white/95">
                  <Icon name={isSequential ? 'layers' : 'book'} className="size-3.5" />
                  {isSequential ? 'Step-by-step lessons' : 'Open access'}
                </span>
              </div>
              <h1 className="text-2xl text-white break-words sm:text-[1.75rem]">{subject.title}</h1>
              {nextStep && !isAllDone ? (
                <p className="mt-1.5 text-sm text-white/90">
                  {isFirstTime ? 'Start here: ' : 'Up next: '}
                  <span className="font-medium text-white">
                    Lesson {nextStep.lessonNumber}: {nextStep.topic.title}
                  </span>
                </p>
              ) : isAllDone ? (
                <p className="mt-1.5 text-sm text-white/90">You have completed every required item in this subject.</p>
              ) : (
                <p className="mt-1.5 text-sm text-white/90">Lessons will appear here as your academy publishes them.</p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              {ctaTopic && (
                <Link to={`${base}/${ctaTopic.id}`} className="btn bg-white text-link shadow-pop hover:bg-lilac focus-visible:outline-white">
                  <Icon name="play" className="size-4" /> {ctaLabel}
                </Link>
              )}
              {isAllDone && nextSubject && nextSubject.has_access !== false && (
                <Link to={`/learn/${id}/subjects/${nextSubject.id}`} className="btn border border-white/35 bg-white/10 text-white hover:bg-white/20 focus-visible:outline-white">
                  Next subject <Icon name="next" className="size-4" />
                </Link>
              )}
            </div>
          </div>
        </div>

        <div className="space-y-4 bg-white px-5 py-4 sm:px-6">
          {subject.description && <RichText html={subject.description} className="max-w-3xl text-ink-2" />}
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile label="Lessons" value={`${subject.lessons_done} / ${lessons.length}`} note={lessons.length === 1 ? 'lesson completed' : 'lessons completed'} />
            <StatTile label="Topics" value={`${completedTopics} / ${totalTopics}`} note={totalTopics === 1 ? 'topic completed' : 'topics completed'} />
            <StatTile
              label="Required items"
              value={`${subject.done} / ${subject.total}`}
              note={subject.total === 0 ? 'no required items' : remainingRequired === 0 ? 'all done' : `${remainingRequired} left`}
            />
            <StatTile
              label="Study content"
              value={totalMinutes > 0 ? `~${totalMinutes} min` : contents(totalVideos, totalFiles) || 'Self-paced'}
              note={totalMinutes > 0 ? contents(totalVideos, totalFiles) || `${totalTopics} topics` : 'videos & materials'}
            />
          </dl>
        </div>
      </section>

      {/* Main 2-column workspace */}
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_21rem]">
        <section aria-labelledby="lessons-heading" className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="lessons-heading" className="text-lg">
              Curriculum ({lessons.length})
            </h2>
            {lessons.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <div role="group" aria-label="Filter lessons" className="pills">
                  <FilterPill active={filter === 'all'} onClick={() => setFilter('all')}>
                    All ({lessons.length})
                  </FilterPill>
                  <FilterPill active={filter === 'remaining'} onClick={() => setFilter('remaining')}>
                    Remaining ({lessons.length - subject.lessons_done})
                  </FilterPill>
                  <FilterPill active={filter === 'completed'} onClick={() => setFilter('completed')}>
                    Completed ({subject.lessons_done})
                  </FilterPill>
                </div>
                {filteredLessons.length > 0 && (
                  <button
                    type="button"
                    aria-expanded={allExpanded}
                    onClick={toggleAll}
                    className="btn-plain min-h-9 px-3 text-xs"
                  >
                    {allExpanded ? 'Collapse all' : 'Expand all'}
                  </button>
                )}
              </div>
            )}
          </div>

          {lessons.length === 0 && (
            <div className="card">
              <Empty>No lessons in this subject yet.</Empty>
            </div>
          )}

          {lessons.length > 0 && filteredLessons.length === 0 && (
            <div className="card flex flex-wrap items-center justify-between gap-3">
              <p className="text-ink-2">
                {filter === 'completed' ? 'No lessons completed yet. Start with Lesson 1 to track your progress.' : 'All lessons in this subject are completed!'}
              </p>
              <button type="button" onClick={() => setFilter('all')} className="btn-plain min-h-9 px-3 text-xs">
                Show all lessons
              </button>
            </div>
          )}

          <ol className="space-y-3">
            {filteredLessons.map((l) => {
              const number = lessons.indexOf(l) + 1
              const isOpen = Boolean(expanded[l.id])
              const blocksNext = isSequential && l.state !== 'locked' && l.state !== 'completed' && lessons[number]?.state === 'locked'
              return (
                <li key={l.id} id={`lesson-${l.id}`}>
                  <LessonCard
                    lesson={l}
                    number={number}
                    isOpen={isOpen}
                    onToggle={() => toggleLesson(l.id)}
                    onJumpToLesson={jumpToLesson}
                    base={base}
                    nextTopicId={nextStep?.topic.id ?? null}
                    blocksNext={blocksNext}
                  />
                </li>
              )
            })}
          </ol>
        </section>

        <aside aria-label="Subject overview and assessments" className="space-y-4 xl:sticky xl:top-28">
          <Panel title="Your path" icon="layers">
            <div className="space-y-3 p-5 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-ink-2">Overall progress</span>
                <span className="font-semibold text-ink">{subject.percent}%</span>
              </div>
              <Bar percent={subject.percent} label="Subject progress bar" />

              {nextStep && !isAllDone ? (
                <div className="rounded-xl border border-line bg-canvas p-3.5">
                  <p className="text-xs font-medium text-link">{isFirstTime ? 'Recommended first step' : 'Continue where you left off'}</p>
                  <p className="mt-1 font-medium text-ink break-words">{nextStep.topic.title}</p>
                  <p className="mt-0.5 text-xs text-ink-2">
                    Lesson {nextStep.lessonNumber}: {nextStep.lessonTitle}
                  </p>
                  <Link to={`${base}/${nextStep.topic.id}`} className="btn-main mt-3 min-h-9 w-full text-xs">
                    <Icon name="play" className="size-3.5" /> {isFirstTime ? 'Open topic' : 'Resume topic'}
                  </Link>
                </div>
              ) : isAllDone ? (
                <div className="rounded-xl bg-ok-bg p-3.5 text-ok">
                  <p className="font-medium">All lessons completed</p>
                  <p className="mt-0.5 text-xs">Review any topic anytime, or check your assignments and exams below.</p>
                </div>
              ) : null}

              {nextLockedLesson && (
                <p className="flex items-start gap-2 rounded-xl bg-neutral-bg p-3 text-xs text-ink-2">
                  <Icon name="lock" className="mt-0.5 size-4 shrink-0" />
                  <span>
                    <strong className="font-medium text-ink">{nextLockedLesson.title}</strong> unlocks once you finish all required items in{' '}
                    <strong className="font-medium text-ink">{nextLockedLesson.locked_by}</strong>.
                  </span>
                </p>
              )}
            </div>
          </Panel>

          <SubjectWork courseId={id} subjectId={subject.id} layout="stack" showEmpty />

          <Panel title="Course shortcuts" icon="folder">
            <ul className="divide-y divide-line text-sm">
              <li>
                <Link to={`/learn/${id}/files`} className="flex items-center justify-between px-5 py-3 hover:bg-canvas">
                  <span>Course files</span>
                  <Icon name="next" className="size-4 text-ink-2" />
                </Link>
              </li>
              <li>
                <Link to={`/learn/${id}/progress`} className="flex items-center justify-between px-5 py-3 hover:bg-canvas">
                  <span>My progress</span>
                  <Icon name="next" className="size-4 text-ink-2" />
                </Link>
              </li>
              <li>
                <Link to={`/learn/${id}/scorecard`} className="flex items-center justify-between px-5 py-3 hover:bg-canvas">
                  <span>Score card</span>
                  <Icon name="next" className="size-4 text-ink-2" />
                </Link>
              </li>
            </ul>
          </Panel>
        </aside>
      </div>
    </div>
  )
}

function LessonCard({
  lesson: l,
  number,
  isOpen,
  onToggle,
  onJumpToLesson,
  base,
  nextTopicId,
  blocksNext,
}: {
  lesson: LearnLesson
  number: number
  isOpen: boolean
  onToggle: () => void
  onJumpToLesson: (title: string) => void
  base: string
  nextTopicId: string | null
  blocksNext: boolean
}) {
  const panelId = useId()
  const isLocked = l.state === 'locked'
  const topicCount = l.topics.length
  const lessonMinutes = l.topics.reduce((sum, t) => sum + (t.minutes || 0), 0)
  const remainingInLesson = Math.max(0, l.total - l.done)
  const metaParts = [
    `${topicCount} ${topicCount === 1 ? 'topic' : 'topics'}`,
    lessonMinutes > 0 ? `${lessonMinutes} min` : '',
    !isLocked && l.total > 0 ? `${l.done}/${l.total} required done` : '',
  ].filter(Boolean)

  return (
    <article className={`card p-0 transition ${isLocked ? 'bg-neutral-bg/70' : l.state === 'in_progress' ? 'border-violet/45' : ''}`}>
      <h3 className="text-base">
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={panelId}
          onClick={onToggle}
          className="flex w-full items-center gap-3.5 rounded-card p-4 text-left transition hover:bg-canvas/70 sm:p-5"
        >
          <StateMark state={l.state} number={number} />
          <div className="min-w-0 flex-1">
            <span className={`block font-display text-base font-semibold break-words ${isLocked ? 'text-ink-2' : 'text-ink'}`}>
              Lesson {number}: {l.title}
            </span>
            <span className="mt-0.5 block text-xs text-ink-2">
              {isLocked ? `Locked — complete ${l.locked_by} to unlock` : metaParts.join(' • ')}
            </span>
            {blocksNext && remainingInLesson > 0 && (
              <span className="mt-1 inline-flex items-center gap-1 rounded-md bg-warn-bg px-2 py-0.5 text-[11px] font-medium text-warn">
                Finish {remainingInLesson} more required {remainingInLesson === 1 ? 'item' : 'items'} to unlock Lesson {number + 1}
              </span>
            )}
          </div>
          {!isLocked && (
            <div className="hidden w-28 sm:block">
              <Bar percent={l.percent} label={`Lesson ${number}: ${l.title} progress`} />
            </div>
          )}
          <StateChip state={l.state} />
          <Icon name="down" className={`size-5 shrink-0 text-ink-2 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
        </button>
      </h3>

      <div id={panelId} hidden={!isOpen} className="border-t border-line px-4 pb-4 sm:px-5">
        {l.description && <RichText html={l.description} className="max-w-3xl pt-3 text-ink-2" />}

        {isLocked && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-white p-3.5 text-sm">
            <p className="flex items-center gap-2 text-ink-2">
              <Icon name="lock" className="size-4 shrink-0" />
              <span>
                Complete all required items in <strong className="font-medium text-ink">{l.locked_by}</strong> to start these topics.
              </span>
            </p>
            {l.locked_by && (
              <button type="button" onClick={() => onJumpToLesson(l.locked_by)} className="link text-xs">
                Go to {l.locked_by}
              </button>
            )}
          </div>
        )}

        {topicCount === 0 && <p className="pt-4 text-sm text-ink-2">No topics have been added to this lesson yet.</p>}

        {topicCount > 0 && (
          <ul className="mt-3 ml-4 divide-y divide-line border-l-2 border-line pl-3 sm:ml-6 sm:pl-4">
            {l.topics.map((t, topicIdx) => (
              <TopicRow
                key={t.id}
                topic={t}
                lessonNumber={number}
                topicNumber={topicIdx + 1}
                locked={isLocked}
                isNext={t.id === nextTopicId}
                to={`${base}/${t.id}`}
              />
            ))}
          </ul>
        )}
      </div>
    </article>
  )
}

function TopicRow({
  topic: t,
  lessonNumber,
  topicNumber,
  locked,
  isNext,
  to,
}: {
  topic: LearnTopic
  lessonNumber: number
  topicNumber: number
  locked: boolean
  isNext: boolean
  to: string
}) {
  const details = [
    contents(t.videos, t.files) || 'Study topic',
    t.minutes ? `${t.minutes} min` : '',
  ]
    .filter(Boolean)
    .join(' • ')

  const requirementPill = !t.is_required ? (
    <span className="rounded-full bg-neutral-bg px-2 py-0.5 text-[11px] font-medium text-ink-2">Optional</span>
  ) : t.total > 0 ? (
    <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${t.done === t.total ? 'bg-ok-bg text-ok' : 'bg-canvas text-ink-2'}`}>
      {t.done}/{t.total} required
    </span>
  ) : null

  if (locked) {
    return (
      <li className="flex items-center gap-3 px-2.5 py-3 text-ink-2">
        <StateMark state="locked" small />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium break-words">
              {lessonNumber}.{topicNumber} {t.title}
            </span>
            {requirementPill}
          </div>
          <span className="block text-xs">{details}</span>
        </div>
        <span className="text-xs font-medium">Locked</span>
      </li>
    )
  }

  const actionLabel = t.state === 'completed' ? 'Review' : t.state === 'in_progress' ? 'Continue' : 'Start'

  return (
    <li>
      <Link
        to={to}
        aria-label={`${actionLabel} ${t.title}`}
        className={`flex items-center gap-3 rounded-xl px-2.5 py-3 transition hover:bg-canvas ${isNext ? 'bg-lilac/45 hover:bg-lilac/70' : ''}`}
      >
        <StateMark state={t.state} small />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-medium break-words text-ink">
              {lessonNumber}.{topicNumber} {t.title}
            </span>
            {isNext && <span className="rounded-full bg-brand px-2 py-0.5 text-[11px] font-medium text-on-brand">Up next</span>}
            {requirementPill}
          </span>
          <span className="mt-0.5 block text-xs text-ink-2">{details}</span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-link">
          {actionLabel} <Icon name="next" className="size-4" />
        </span>
      </Link>
    </li>
  )
}

function StatTile({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-xl border border-line bg-canvas/60 px-3.5 py-2.5">
      <dt className="text-xs text-ink-2">{label}</dt>
      <dd className="mt-0.5 font-display text-base font-semibold text-ink">{value}</dd>
      <dd className="text-[11px] text-ink-2">{note}</dd>
    </div>
  )
}

function FilterPill({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`min-h-8 rounded-lg px-3 text-xs font-medium whitespace-nowrap transition ${active ? 'bg-brand-soft text-ink' : 'text-ink-2 hover:text-ink'}`}
    >
      {children}
    </button>
  )
}

function findNextStep(
  lessons: LearnLesson[],
  preferredTopicId?: string,
): { lessonNumber: number; lessonTitle: string; topic: LearnTopic } | null {
  if (preferredTopicId) {
    for (let i = 0; i < lessons.length; i++) {
      if (lessons[i].state === 'locked') continue
      const match = lessons[i].topics.find((t) => t.id === preferredTopicId)
      if (match) return { lessonNumber: i + 1, lessonTitle: lessons[i].title, topic: match }
    }
  }
  // Prefer an unlocked, unfinished required topic across lessons first.
  for (let i = 0; i < lessons.length; i++) {
    const lesson = lessons[i]
    if (lesson.state === 'locked') continue
    const match = lesson.topics.find((t) => t.is_required && t.state !== 'completed' && (t.total === 0 || t.done < t.total))
    if (match) return { lessonNumber: i + 1, lessonTitle: lesson.title, topic: match }
  }
  // Fallback to any unlocked in-progress or open topic.
  for (let i = 0; i < lessons.length; i++) {
    const lesson = lessons[i]
    if (lesson.state === 'locked') continue
    const match = lesson.topics.find((t) => t.state === 'in_progress') ?? lesson.topics.find((t) => t.state === 'open')
    if (match) return { lessonNumber: i + 1, lessonTitle: lesson.title, topic: match }
  }
  return null
}
