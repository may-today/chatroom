/** Wire protocol shared by the browser client and the ChatRoom Durable Object. */

export const LIMITS = {
  nameMaxLength: 18,
  messageMaxLength: 32,
  cooldownMs: 10_000,
  /** Between two fireworks from one user. */
  fireworkCooldownMs: 5_000,
  /** Messages sent in the welcome frame on first join. */
  historyOnJoin: 50,
  /** Max messages per /api/history page. */
  historyPageSize: 50,
} as const

/** Name colors are indices into the client's palette. */
export const NAME_COLOR_COUNT = 12

/** Heartbeat frames; the server answers PING with PONG without waking the Durable Object. */
export const PING = 'ping'
export const PONG = 'pong'

/** WebSocket close codes the server uses to refuse a join; clients must not auto-reconnect on these. */
export const CLOSE_REJECTED = 4001

export interface ChatUser {
  name: string
  /** Four digits, distinguishes users sharing a name. */
  suffix: string
  color: number
}

export interface ChatMessage {
  /** Monotonic room-wide sequence; 0 for messages that were not persisted (only echoed to the sender). */
  seq: number
  ts: number
  user: ChatUser
  text: string
}

/** A live-only event: never stored or replayed. */
export interface Firework {
  user: ChatUser
  /** Decides position, shape and sparks, so every screen draws the same firework. */
  seed: number
}

export interface HistoryPage {
  messages: ChatMessage[]
  hasMore: boolean
}

/** Where the room stands in its opening hours. */
export interface RoomPhase {
  open: boolean
  /** Epoch ms the current open (or closed) period began; null when the room never closes. */
  lastChange: number | null
  /** Epoch ms of the next open/close switch; null when the room never closes. */
  nextChange: number | null
}

/** `GET /api/online`: what the lobby shows before joining. */
export interface RoomStatus extends RoomPhase {
  online: number
  /** Opening hours in `timeZone`, e.g. "23:00–04:00"; null when the room never closes. */
  hours: string | null
  timeZone: string
}

/** Query parameters of `GET /api/ws`. */
export interface JoinParams {
  name: string
  suffix?: string
  color?: number
  /** Last seq the client has; the server replays newer messages instead of the latest page. */
  since?: number
}

export type ClientFrame = { t: 'say'; text: string } | { t: 'firework' }

export type ErrorCode = 'invalid_name' | 'too_many_connections' | 'closed' | 'cooldown' | 'rate_limited' | 'busy'

export type ServerFrame =
  | ({
      t: 'welcome'
      user: ChatUser
      online: number
      notice: string
      history: ChatMessage[]
      hasMore: boolean
      /** True when `history` is the latest page rather than a continuation of `since`. */
      replace: boolean
    } & RoomPhase)
  | { t: 'msg'; msg: ChatMessage }
  | { t: 'del'; seq: number }
  | { t: 'fireworks'; list: Firework[] }
  | { t: 'online'; count: number }
  | ({ t: 'status' } & RoomPhase)
  | { t: 'error'; code: ErrorCode; message: string; retryAfterMs?: number }
