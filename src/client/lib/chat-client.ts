import {
  CLOSE_REJECTED,
  LIMITS,
  NAME_COLOR_COUNT,
  PING,
  PONG,
  type ChatMessage,
  type ChatUser,
  type ClientFrame,
  type Firework,
  type HistoryPage,
  type JoinParams,
  type RoomPhase,
  type RoomStatus,
  type ServerFrame,
} from '../../shared/protocol'

export type ConnectionStatus = 'idle' | 'connecting' | 'open' | 'reconnecting' | 'rejected'
export type NoticeTone = 'info' | 'success' | 'warn' | 'error'

export type ChatLine =
  | { kind: 'chat'; key: string; msg: ChatMessage }
  | { kind: 'notice'; key: string; tone: NoticeTone; text: string; ts: number }

export interface ChatState {
  status: ConnectionStatus
  /** Identity confirmed by the server; null until the first welcome. */
  user: ChatUser | null
  lines: ChatLine[]
  online: number | null
  roomOpen: boolean
  /** Why the server refused the join; the name can be edited and resubmitted. */
  rejection: string | null
  /** Welcome text from the first join, shown once as a dialog. */
  welcomeNotice: string | null
  hasMore: boolean
  loadingOlder: boolean
  /** Epoch ms until which sending is blocked. */
  cooldownUntil: number
  /** False for a few seconds after setting off a firework. */
  fireworkReady: boolean
  /** Bounds of the current open/closed period; null when the room never closes (or not loaded yet). */
  lastChange: RoomPhase['lastChange']
  nextChange: RoomPhase['nextChange']
  /** Station schedule from `/api/online`; null until the first fetch. */
  schedule: Pick<RoomStatus, 'hours' | 'timeZone'> | null
  /** Latest messages shown in the lobby before joining, oldest first. */
  preview: ChatMessage[]
  /** When this session was first welcomed; null while not joined. */
  connectedAt: number | null
}

const NAME_KEY = 'maydayland_name'
const IDENTITY_KEY = 'maydayland_identity'
const MAX_LINES = 500
const HEARTBEAT_MS = 20_000
const PONG_TIMEOUT_MS = 8_000
const RECONNECT_BASE_MS = 500
const RECONNECT_MAX_MS = 15_000
const LOBBY_PREVIEW_COUNT = 5

export const savedName = (): string => localStorage.getItem(NAME_KEY) ?? ''

/** Suffix/color the server assigned last time, so reconnects and reloads keep the same look. */
function savedIdentity(): Pick<ChatUser, 'suffix' | 'color'> {
  try {
    const stored = JSON.parse(localStorage.getItem(IDENTITY_KEY) ?? 'null') as Partial<ChatUser> | null
    if (stored && typeof stored.suffix === 'string' && typeof stored.color === 'number') {
      return { suffix: stored.suffix, color: stored.color }
    }
  } catch {
    // Corrupt entry: fall through to a fresh identity.
  }
  return {
    suffix: Math.floor(Math.random() * 10_000)
      .toString()
      .padStart(4, '0'),
    color: Math.floor(Math.random() * NAME_COLOR_COUNT),
  }
}

/** Owns the room WebSocket: join, heartbeat, backoff reconnect with `since` replay, history paging. */
class ChatClient {
  private state: ChatState = {
    status: 'idle',
    user: null,
    lines: [],
    online: null,
    roomOpen: true,
    lastChange: null,
    nextChange: null,
    rejection: null,
    welcomeNotice: null,
    hasMore: false,
    loadingOlder: false,
    cooldownUntil: 0,
    fireworkReady: true,
    schedule: null,
    preview: [],
    connectedAt: null,
  }
  private readonly listeners = new Set<() => void>()
  private readonly fireworkListeners = new Set<(fireworks: Firework[]) => void>()
  private ws: WebSocket | null = null
  private join: JoinParams | null = null
  private lastSeq = 0
  private attempt = 0
  private localKey = 0
  private reconnectTimer: number | undefined
  private heartbeatTimer: number | undefined
  private pongTimer: number | undefined

  constructor() {
    window.addEventListener('online', () => this.redial())
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  /** Fireworks are moments rather than state: whoever is listening when one arrives shows it. */
  onFireworks = (listener: (fireworks: Firework[]) => void) => {
    this.fireworkListeners.add(listener)
    return () => {
      this.fireworkListeners.delete(listener)
    }
  }

  getSnapshot = () => this.state

  /** Lobby data: room status and the latest few messages. Failures keep the previous values. */
  async refreshLobby() {
    const [status, page] = await Promise.all([
      fetchJson<RoomStatus>('/api/online'),
      fetchJson<HistoryPage>(`/api/history?limit=${LOBBY_PREVIEW_COUNT}`),
    ])
    if (status) {
      const { online, open, lastChange, nextChange, hours, timeZone } = status
      this.update({ schedule: { hours, timeZone } })
      // Once joined, the socket owns these.
      if (!this.state.user) this.update({ online, roomOpen: open, lastChange, nextChange })
    }
    if (page) this.update({ preview: page.messages })
  }

  connect(name: string) {
    this.join = { name, ...savedIdentity() }
    this.update({ status: 'connecting', rejection: null })
    this.open()
  }

  /** Skips the backoff wait while reconnecting. */
  redial() {
    if (this.state.status !== 'reconnecting') return
    window.clearTimeout(this.reconnectTimer)
    this.open()
  }

  /** Hangs up and returns to the lobby; joining again starts a fresh log. */
  leave() {
    const ws = this.ws
    this.ws = null
    this.join = null
    this.lastSeq = 0
    this.attempt = 0
    window.clearTimeout(this.reconnectTimer)
    this.stopHeartbeat()
    ws?.close(1000)
    this.update({
      status: 'idle',
      user: null,
      lines: [],
      hasMore: false,
      loadingOlder: false,
      rejection: null,
      welcomeNotice: null,
      connectedAt: null,
    })
  }

  /** Returns false when the frame could not be sent (offline, closed room, cooling down). */
  send(text: string): boolean {
    const { roomOpen, cooldownUntil } = this.state
    if (this.ws?.readyState !== WebSocket.OPEN || !roomOpen || Date.now() < cooldownUntil) return false
    this.ws.send(JSON.stringify({ t: 'say', text } satisfies ClientFrame))
    this.update({ cooldownUntil: Date.now() + LIMITS.cooldownMs })
    return true
  }

  /** Asks the server for a firework; it comes back to everyone, this client included. */
  launchFirework() {
    const { roomOpen, fireworkReady } = this.state
    if (this.ws?.readyState !== WebSocket.OPEN || !roomOpen || !fireworkReady) return
    this.ws.send(JSON.stringify({ t: 'firework' } satisfies ClientFrame))
    this.update({ fireworkReady: false })
    window.setTimeout(() => this.update({ fireworkReady: true }), LIMITS.fireworkCooldownMs)
  }

  async loadOlder() {
    const { hasMore, loadingOlder, lines } = this.state
    if (!hasMore || loadingOlder) return
    const oldest = lines.find((l) => l.kind === 'chat' && l.msg.seq > 0)
    if (oldest?.kind !== 'chat') {
      this.update({ hasMore: false })
      return
    }
    this.update({ loadingOlder: true })
    try {
      const res = await fetch(`/api/history?before=${oldest.msg.seq}&limit=${LIMITS.historyPageSize}`)
      if (!res.ok) throw new Error(`history ${res.status}`)
      const page = (await res.json()) as HistoryPage
      if (!this.state.user) return // Left the room while loading.
      const older = page.messages.filter((m) => m.seq < oldest.msg.seq).map((m) => this.chatLine(m))
      this.update({ lines: [...older, ...this.state.lines], hasMore: page.hasMore, loadingOlder: false })
    } catch {
      this.update({ loadingOlder: false })
      this.pushNotice('error', '载入历史消息失败')
    }
  }

  private open() {
    if (!this.join) return
    const query = new URLSearchParams({
      name: this.join.name,
      suffix: this.join.suffix ?? '',
      color: String(this.join.color ?? ''),
    })
    if (this.lastSeq > 0) query.set('since', String(this.lastSeq))
    const protocol = location.protocol === 'https:' ? 'wss' : 'ws'
    const ws = new WebSocket(`${protocol}://${location.host}/api/ws?${query}`)
    this.ws = ws
    ws.onopen = () => this.startHeartbeat(ws)
    ws.onmessage = (event) => {
      if (this.ws === ws) this.handleData(event.data)
    }
    ws.onclose = (event) => {
      if (this.ws === ws) this.handleDisconnect(event.code)
    }
  }

  private handleData(data: unknown) {
    if (typeof data !== 'string') return
    if (data === PONG) {
      window.clearTimeout(this.pongTimer)
      return
    }
    let frame: ServerFrame
    try {
      frame = JSON.parse(data) as ServerFrame
    } catch {
      return
    }
    switch (frame.t) {
      case 'welcome':
        return this.handleWelcome(frame)
      case 'msg': {
        const { msg } = frame
        if (msg.seq > 0) {
          if (msg.seq <= this.lastSeq) return
          this.lastSeq = msg.seq
        }
        return this.appendLines([this.chatLine(msg)])
      }
      case 'del':
        return this.update({ lines: this.state.lines.filter((l) => l.kind !== 'chat' || l.msg.seq !== frame.seq) })
      case 'fireworks':
        for (const listener of this.fireworkListeners) listener(frame.list)
        return
      case 'online':
        return this.update({ online: frame.count })
      case 'status': {
        const { open, lastChange, nextChange } = frame
        if (open) {
          this.update({ roomOpen: true, lastChange, nextChange })
          return this.pushNotice('success', '「透露」聊天室开门啦')
        }
        // The server has just cleared the history; mirror it.
        return this.update({
          roomOpen: false,
          lastChange,
          nextChange,
          hasMore: false,
          lines: [this.notice('error', '「透露」聊天室打烊了，留言已清空')],
        })
      }
      case 'error':
        if (frame.code === 'invalid_name' || frame.code === 'too_many_connections') {
          return this.update({ status: 'rejected', rejection: frame.message })
        }
        if (frame.code === 'cooldown' && frame.retryAfterMs) {
          this.update({ cooldownUntil: Date.now() + frame.retryAfterMs })
        }
        if (frame.code === 'closed') this.update({ roomOpen: false })
        return this.pushNotice('error', frame.message)
    }
  }

  private handleWelcome(frame: Extract<ServerFrame, { t: 'welcome' }>) {
    const rejoin = this.state.user !== null
    this.attempt = 0
    const history = frame.history.filter((m) => frame.replace || m.seq > this.lastSeq).map((m) => this.chatLine(m))
    this.lastSeq = Math.max(this.lastSeq, frame.history.at(-1)?.seq ?? 0)
    const notices: ChatLine[] = [
      rejoin ? this.notice('info', 'CONNECT · 已重新连接') : this.notice('success', frame.notice),
      ...(frame.open ? [] : [this.notice('error', '「透露」聊天室打烊中')]),
    ]
    if (this.join) {
      // Keep the server-confirmed look; only remember the name if the server kept it (reserved names are remapped).
      localStorage.setItem(IDENTITY_KEY, JSON.stringify({ suffix: frame.user.suffix, color: frame.user.color }))
      if (frame.user.name === this.join.name) localStorage.setItem(NAME_KEY, frame.user.name)
      this.join = { ...this.join, suffix: frame.user.suffix, color: frame.user.color }
    }
    this.update({
      status: 'open',
      user: frame.user,
      online: frame.online,
      roomOpen: frame.open,
      lastChange: frame.lastChange,
      nextChange: frame.nextChange,
      welcomeNotice: this.state.welcomeNotice ?? frame.notice,
      connectedAt: this.state.connectedAt ?? Date.now(),
      hasMore: frame.replace ? frame.hasMore : this.state.hasMore,
      // Closed means the server's history is gone, possibly while we were disconnected.
      lines: !frame.open
        ? notices
        : capLines(frame.replace ? [...history, ...notices] : [...this.state.lines, ...history, ...notices]),
    })
  }

  private handleDisconnect(code: number) {
    this.stopHeartbeat()
    this.ws = null
    if (code === CLOSE_REJECTED || this.state.status === 'rejected') {
      this.update({ status: 'rejected' })
      return
    }
    if (this.state.status === 'open') this.pushNotice('warn', 'NO CARRIER · 连接已断开，正在重拨…')
    else if (this.attempt === 0) this.pushNotice('error', '连接失败，正在重试…')
    const delay = Math.min(RECONNECT_MAX_MS, RECONNECT_BASE_MS * 2 ** this.attempt) * (0.5 + Math.random() / 2)
    this.attempt++
    this.update({ status: 'reconnecting' })
    this.reconnectTimer = window.setTimeout(() => this.open(), delay)
  }

  private startHeartbeat(ws: WebSocket) {
    this.stopHeartbeat()
    this.heartbeatTimer = window.setInterval(() => {
      ws.send(PING)
      this.pongTimer = window.setTimeout(() => {
        // No pong: treat the socket as dead without waiting for a close handshake that may never come.
        if (this.ws !== ws) return
        this.handleDisconnect(1006)
        ws.close()
      }, PONG_TIMEOUT_MS)
    }, HEARTBEAT_MS)
  }

  private stopHeartbeat() {
    window.clearInterval(this.heartbeatTimer)
    window.clearTimeout(this.pongTimer)
  }

  private chatLine(msg: ChatMessage): ChatLine {
    return { kind: 'chat', key: msg.seq > 0 ? `m${msg.seq}` : `l${++this.localKey}`, msg }
  }

  private notice(tone: NoticeTone, text: string): ChatLine {
    return { kind: 'notice', key: `l${++this.localKey}`, tone, text, ts: Date.now() }
  }

  private pushNotice(tone: NoticeTone, text: string) {
    this.appendLines([this.notice(tone, text)])
  }

  private appendLines(added: ChatLine[]) {
    const lines = capLines([...this.state.lines, ...added])
    this.update({ lines, hasMore: this.state.hasMore || lines.length < this.state.lines.length + added.length })
  }

  private update(patch: Partial<ChatState>) {
    this.state = { ...this.state, ...patch }
    for (const listener of this.listeners) listener()
  }
}

async function fetchJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url)
    return res.ok ? ((await res.json()) as T) : null
  } catch {
    return null
  }
}

function capLines(lines: ChatLine[]): ChatLine[] {
  return lines.length > MAX_LINES ? lines.slice(-MAX_LINES) : lines
}

export const chatClient = new ChatClient()
