// What the browser and the realtime service say to each other: docs/liveclass/SIGNALING_PROTOCOL.md

export type Person = {
  id: string
  name: string
  role: 'host' | 'student'
  hand_raised: boolean
  connected: boolean
  audio: boolean
  video: boolean
  screen: boolean
  /** What the teacher lets this person turn on. The media server enforces it. */
  audio_allowed: boolean
  video_allowed: boolean
  /** Who this is in the LMS. Only teachers are told. */
  member?: string
}

export type ChatMessage = { id: string; name: string; role: string; text: string; at: string }

export type RoomAccess = {
  /** A path on this site, or a full address when the live server has its own. */
  ws_path: string
  ticket: string
  ice_servers: RTCIceServer[]
  started_at: string
  duration_minutes: number
  server_time: string
  ends_at: string
  /** What the teacher may still add. */
  extend_minutes: number
  extensions_left: number
}

export type RoomSnapshot = { room: string; you: Person; participants: Person[]; chat: ChatMessage[]; recording?: boolean; seconds_left?: number; resume: string; resume_seconds: number }

export type Message = { type: string; data: Record<string, unknown> }

/** Why a visit ended for good. */
export type EndReason = 'left' | 'class_ended' | 'time_up' | 'elsewhere' | 'removed' | 'refused'

export const CLOSED = { unauthorized: 4001, replaced: 4002, removed: 4003, room: 4004, tooFast: 4005, restart: 1012 } as const
