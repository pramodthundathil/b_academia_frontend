import { useState } from 'react'
import { Link } from 'react-router'
import { DataList } from '../../components/DataList'
import { Icon } from '../../components/icons'
import { KindTile, materialKind } from '../../components/Kind'
import { Badge } from '../../components/ui'
import { date, fileSize } from '../../lib/format'
import { useCan } from '../../lib/session'
import type { Material } from '../../lib/types'
import { STATUSES } from '../books/options'
import { MaterialName } from '../books/parts'
import { AddMaterials } from './AddMaterials'
import { nodeLink } from './Builder'
import { MaterialTools } from './MaterialTools'

export const KINDS = { recording: 'Class recording', reference: 'Reference file', link: 'Link' }

/** What a file is, in one line under its name. Only what is known. */
const facts = (m: Material) => [KINDS[m.kind], m.page_count > 0 && `${m.page_count} ${m.page_count === 1 ? 'page' : 'pages'}`, m.size > 0 && fileSize(m.size)].filter(Boolean).join(' · ')

/** Everything uploaded to a course. */
export function CourseMaterials({ courseId }: { courseId: string }) {
  const can = useCan()
  const [open, setOpen] = useState(false)
  return (
    <>
      <DataList<Material>
        url="/materials/"
        fixed={{ course: courseId }}
        search="Search files"
        action={
          can('material.upload') && (
            <button type="button" className="btn-main" onClick={() => setOpen(true)}>
              <Icon name="upload" /> Upload
            </button>
          )
        }
        filters={[
          { name: 'kind', label: 'Type', options: [{ value: 'recording', label: 'Recordings' }, { value: 'reference', label: 'Files' }, { value: 'link', label: 'Links' }] },
          { name: 'status', label: 'Status', options: STATUSES, isMenu: true },
        ]}
        columns={[
          {
            head: 'Name',
            sort: 'title',
            cell: (m) => (
              <div className="flex min-w-40 items-center gap-3">
                <KindTile kind={materialKind(m)} />
                <div className="min-w-0">
                  <MaterialName material={m} />
                  <p className="text-xs text-ink-2">{facts(m)}</p>
                </div>
              </div>
            ),
          },
          {
            head: 'Topic',
            cell: (m) =>
              m.topic_id ? (
                <Link to={nodeLink(courseId, 'topic', m.topic_id)} className="link">
                  {m.topic}
                </Link>
              ) : (
                'Whole course'
              ),
          },
          { head: 'Status', cell: (m) => <Badge value={m.status} /> },
          { head: 'Added', sort: 'added', cell: (m) => <span className="whitespace-nowrap">{date(m.created_at)}</span> },
          ...(can('material.upload') ? [{ head: 'Actions', right: true, cell: (m: Material) => <MaterialTools material={m} /> }] : []),
        ]}
        empty="No recordings or reference files yet."
      />
      {open && <AddMaterials courseId={courseId} onClose={() => setOpen(false)} />}
    </>
  )
}
