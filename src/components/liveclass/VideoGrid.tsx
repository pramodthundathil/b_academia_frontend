import { useEffect, useState } from 'react'
import type { Peer, Room, RoomState } from '../../lib/rtc/room'
import { Icon } from '../icons'
import { arrange } from './arrange'
import { ScreenSharePanel } from './ScreenSharePanel'
import { VideoTile } from './VideoTile'

/** The main picture, and everyone else in pages. Only the pictures on the screen are downloaded. */
export function VideoGrid({ room, state }: { room: Room; state: RoomState }) {
  const { me, people, mine } = state
  const [wantedPage, setPage] = useState(0)
  const sharer = people.find((p) => p.screen && p.role === 'host')
  const isSharing = !!sharer || !!mine.screen
  const { main, tiles, page, pages, looking } = arrange(people, me, isSharing, wantedPage)
  const ids = looking.join()
  const isIn = state.status === 'joined'
  useEffect(() => {
    if (isIn) room.look(ids ? ids.split(',') : [])
  }, [room, ids, isIn])

  const hasStage = isSharing || !!main
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 p-3">
      {hasStage && (
        <div className="min-h-0 flex-1">
          {isSharing ? <ScreenSharePanel name={sharer?.name} screen={sharer ? sharer.tracks.screen : mine.screen} /> : <PeerTile whole person={main!} />}
        </div>
      )}
      <div className={hasStage ? 'grid shrink-0 grid-cols-4 gap-2 max-sm:grid-cols-3' : `grid min-h-0 flex-1 content-center gap-3 overflow-y-auto ${tiles.length > 4 ? 'grid-cols-2 lg:grid-cols-3' : tiles.length > 1 ? 'sm:grid-cols-2' : 'mx-auto w-full max-w-2xl'}`}>
        {tiles.map((p, i) =>
          p ? (
            <div key={p.id} className={hasStage && i > 2 ? 'max-sm:hidden' : ''}><PeerTile person={p} /></div>
          ) : (
            <VideoTile key="me" name={me ? `${me.name} (you)` : 'You'} video={mine.video} isMuted={!mine.audio} handRaised={me?.hand_raised} mirrored />
          ),
        )}
      </div>
      {pages > 1 && (
        <nav aria-label="Pages of people" className="flex shrink-0 items-center justify-center gap-3 text-sm">
          <button type="button" aria-label="Previous people" className="btn-icon text-white hover:bg-white/10 hover:text-white disabled:opacity-40" disabled={page === 0} onClick={() => setPage(page - 1)}><Icon name="back" /></button>
          <span aria-live="polite">Page {page + 1} of {pages}</span>
          <button type="button" aria-label="More people" className="btn-icon text-white hover:bg-white/10 hover:text-white disabled:opacity-40" disabled={page === pages - 1} onClick={() => setPage(page + 1)}><Icon name="next" /></button>
        </nav>
      )}
    </div>
  )
}

function PeerTile({ person: p, whole }: { person: Peer; whole?: boolean }) {
  const note = !p.connected ? 'Reconnecting…' : p.link === 'connecting' ? 'Connecting…' : p.video && !p.tracks.video ? 'Picture paused: weak connection' : undefined
  return <VideoTile whole={whole} name={p.role === 'host' ? `${p.name} (teacher)` : p.name} video={p.video && p.tracks.video} isMuted={!p.audio} handRaised={p.hand_raised} note={note} />
}
