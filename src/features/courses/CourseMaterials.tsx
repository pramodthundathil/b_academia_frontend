import { useState } from 'react'
import { Link } from 'react-router'
import { DataList } from '../../components/DataList'
import { Icon } from '../../components/icons'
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

/** Everything uploaded to a course. */
export function CourseMaterials({ courseId }: { courseId: string }) {
  const can = useCan()
  const [open, setOpen] = useState(false)
  return (
    <>
      <DataList<Material>
        url="/materials/"
        fixed={{ course: courseId }}
        search="Search materials"
        action={
          can('material.upload') && (
            <button type="button" className="btn-main" onClick={() => setOpen(true)}>
              <Icon name="upload" /> Upload materials
            </button>
          )
        }
        filters={[
          { name: 'kind', label: 'Type', options: Object.entries(KINDS).map(([value, label]) => ({ value, label })) },
          { name: 'status', label: 'Status', options: STATUSES },
        ]}
        columns={[
          {
            head: 'Name',
            sort: 'title',
            cell: (m) => (
              <MaterialName material={m} />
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
          { head: 'Type', cell: (m) => KINDS[m.kind] },
          { head: 'Status', cell: (m) => <Badge value={m.status} /> },
          { head: 'Pages', sort: 'pages', cell: (m) => m.page_count || '–' },
          { head: 'Size', sort: 'size', cell: (m) => (m.size ? fileSize(m.size) : '–') },
          { head: 'Added', sort: 'added', cell: (m) => `${date(m.created_at)}${m.by ? ` by ${m.by}` : ''}` },
          ...(can('material.upload') ? [{ head: 'Actions', right: true, cell: (m: Material) => <MaterialTools material={m} /> }] : []),
        ]}
        empty="No recordings or reference files yet."
      />
      {open && <AddMaterials courseId={courseId} onClose={() => setOpen(false)} />}
    </>
  )
}
