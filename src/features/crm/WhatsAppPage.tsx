import { Link } from 'react-router'
import { DataList } from '../../components/DataList'
import { Badge, Empty, Loaded, PageHead, Who } from '../../components/ui'
import { when } from '../../lib/format'
import { useApi } from '../../lib/query'
import { useCan } from '../../lib/session'
import type { Lead, WhatsApp } from '../../lib/types'
import { stageColumn } from './parts'

export default function WhatsAppPage() {
  const query = useApi<WhatsApp>('/crm/whatsapp/')
  const manage = useCan()('crm.manage')
  return (
    <>
      <PageHead title="WhatsApp" note={query.data?.connected ? `Chats on ${query.data.number}` : 'Chats with your leads'}>
        {manage && (
          <Link to="/crm/whatsapp/setup" className="btn-plain">
            Set up
          </Link>
        )}
      </PageHead>
      <Loaded query={query}>
        {(w) => (
          <>
            {w.problem && (
              <p role="alert" className="card mb-6 text-bad">
                {w.problem}
              </p>
            )}
            {!w.connected && (
              <div className="card mb-6">
                <Empty icon="chat">{manage ? 'Your academy’s WhatsApp number is not connected yet. Press Set up to connect it.' : 'Your academy’s WhatsApp number is not connected yet. Ask your admin.'}</Empty>
              </div>
            )}
            <DataList<Lead>
              url="/leads/"
              fixed={{ chats: '1', ordering: '-chat' }}
              search="Search name, phone or email"
              filters={[{ name: 'show', label: 'Chats', options: [{ value: 'unread', label: 'Unread' }] }]}
              columns={[
                { head: 'Lead', cell: (l) => <Who name={l.name} to={`/crm/leads/${l.id}?tab=whatsapp`} note={l.phone} /> },
                {
                  head: 'Latest message',
                  cell: (l) => (
                    <span className="flex max-w-sm items-center gap-2">
                      {l.wa_unread && <Badge value="open">New</Badge>}
                      <span className={`min-w-0 truncate ${l.wa_unread ? 'font-medium' : ''}`}>{l.last_message}</span>
                    </span>
                  ),
                },
                { head: 'When', cell: (l) => when(l.wa_last_at) },
                stageColumn,
                { head: 'Given to', cell: (l) => l.assigned_to || 'Nobody' },
              ]}
              empty="No chats here. When someone writes to your number, they appear here and become a lead."
            />
          </>
        )}
      </Loaded>
    </>
  )
}
