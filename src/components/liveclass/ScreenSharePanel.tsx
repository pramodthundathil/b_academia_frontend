import { VideoTile } from './VideoTile'

/** The shared screen, never cropped. No name means it is this person's own. */
export function ScreenSharePanel({ name, screen }: { name?: string; screen?: MediaStreamTrack }) {
  return <VideoTile whole name={name ? `${name}’s screen` : 'Your screen'} video={screen} isMuted={false} />
}
