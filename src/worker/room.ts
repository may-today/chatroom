import { DurableObject } from 'cloudflare:workers'
import {
  CLOSE_REJECTED,
  LIMITS,
  NAME_COLOR_COUNT,
  PING,
  PONG,
  type ChatMessage,
  type ChatUser,
  type ClientFrame,
  type ErrorCode,
  type Firework,
  type HistoryPage,
  type RoomPhase,
  type RoomStatus,
  type ServerFrame,
} from '../shared/protocol'
import { describeOpenHours, isOpen, nextTransition, parseOpenHours, previousTransition, type OpenHours } from './hours'
import { createModerator, type Moderator } from './moderation'
import { KeyedRateLimiter, TokenBucket } from './rate-limit'
import { createTmsCheck } from './tms'

const RESERVED_NAMES: Record<string, true> = { guest: true, admin: true, root: true }
const RESERVED_FALLBACK = '胡萝卜'
const MAX_CONNECTIONS_PER_IP = 8
/** Per-IP budget shared by all connections behind one address (NAT-friendly), on top of the per-connection cooldown. */
const IP_BURST = 5
const IP_PER_SECOND = 0.5
/** Everyone one address may connect can set one off together; steady fire is slower. */
const FIREWORK_IP_BURST = MAX_CONNECTIONS_PER_IP
const FIREWORK_IP_PER_SECOND = 1
/** Fireworks go out in batches, so the frame rate stays flat however many people join in. */
const FIREWORK_BATCH_MS = 250
const FIREWORK_BATCH_SIZE = 5
const MAX_FRAME_LENGTH = 1024
const MAX_STORED_MESSAGES = 2000
const TRIM_EVERY_INSERTS = 100
const REPLAY_LIMIT = 200
const ONLINE_BROADCAST_DELAY_MS = 2000
/** Control characters, zero-width spaces and bidi overrides; ZWJ stays so emoji sequences survive. */
const UNSAFE_CHARS = /[\p{Cc}\u200B\u200E\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]/gu

interface Attachment {
  user: ChatUser
  ip: string
  lastSayAt: number
}

interface Member {
  ws: WebSocket
  att: Attachment
}

type MessageRow = { seq: number; ts: number; name: string; suffix: string; color: number; text: string }

/** One room = one Durable Object: owns every socket, the message log and the opening-hours schedule. */
export class ChatRoom extends DurableObject<Env> {
  private readonly hours: OpenHours | null
  private readonly moderator: Moderator
  private readonly joinLimiter?: KeyedRateLimiter
  private readonly ipLimiter = new KeyedRateLimiter(IP_BURST, IP_PER_SECOND)
  private readonly broadcastBucket: TokenBucket
  /** One to spare, so network jitter never makes a client that keeps the cooldown look early. */
  private readonly fireworkUserLimiter = new KeyedRateLimiter(2, 1000 / LIMITS.fireworkCooldownMs)
  private readonly fireworkIpLimiter = new KeyedRateLimiter(FIREWORK_IP_BURST, FIREWORK_IP_PER_SECOND)
  /** Waiting to be shown to the room, oldest first: at most one per user (by userId), so everyone gets a turn. */
  private readonly fireworkQueue = new Map<string, Firework>()
  private fireworkTimer: number | undefined
  private onlineTimer: number | undefined
  private insertsSinceTrim = 0
  private keywords: string[]

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    this.hours = parseOpenHours(env.OPEN_HOURS, env.TIMEZONE)
    const tmsCheck = createTmsCheck(env)
    this.moderator = createModerator(() => this.keywords, tmsCheck)
    // Rejected names also cost a TMS request and never count towards the socket limit.
    if (tmsCheck) this.joinLimiter = new KeyedRateLimiter(MAX_CONNECTIONS_PER_IP, 1)
    const perSecond = Math.max(1, Number(env.MAX_BROADCAST_PER_SEC) || 5)
    this.broadcastBucket = new TokenBucket(perSecond, perSecond)
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS keywords (word TEXT PRIMARY KEY)')
    this.keywords = this.readKeywords()
    ctx.storage.sql.exec(`CREATE TABLE IF NOT EXISTS messages (
      seq INTEGER PRIMARY KEY AUTOINCREMENT,
      ts INTEGER NOT NULL,
      name TEXT NOT NULL,
      suffix TEXT NOT NULL,
      color INTEGER NOT NULL,
      text TEXT NOT NULL
    )`)
    // Heartbeats are answered by the runtime, so idle rooms can hibernate.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG))
  }

  /** WebSocket join: `/api/ws?name=&suffix=&color=&since=` (see JoinParams). */
  async fetch(request: Request): Promise<Response> {
    const params = new URL(request.url).searchParams
    const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown'
    const [client, server] = Object.values(new WebSocketPair())
    const response = new Response(null, { status: 101, webSocket: client })

    const reject = (code: ErrorCode, message: string) => {
      // Plain accept: the socket is closed right away, so it never joins the hibernatable set.
      server.accept()
      this.fail(server, code, message)
      server.close(CLOSE_REJECTED, code)
      return response
    }

    const name = resolveName(params.get('name'))
    if (!name) return reject('invalid_name', '请输入代号')
    if (this.joinLimiter && !this.joinLimiter.tryTake(ip)) return reject('too_many_connections', '连接太频繁，稍后再试')
    if (!(await this.moderator.allowName(name))) return reject('invalid_name', '这个代号不合适，换一个吧')

    // Other joins can complete during the remote check. Allocate suffixes from the current set.
    const peers = this.members()
    if (peers.filter((p) => p.att.ip === ip).length >= MAX_CONNECTIONS_PER_IP) {
      return reject('too_many_connections', '同一网络的连接太多了，稍后再试')
    }
    this.ctx.acceptWebSocket(server)
    const user: ChatUser = {
      name,
      suffix: pickSuffix(name, params.get('suffix'), peers),
      color: pickColor(params.get('color')),
    }
    server.serializeAttachment({ user, ip, lastSayAt: 0 } satisfies Attachment)

    await this.ensureSchedule()
    this.send(server, {
      t: 'welcome',
      user,
      online: peers.length + 1,
      ...this.phase(Date.now()),
      notice: `Hi ${user.name}#${user.suffix}，欢迎加入「透露」聊天室！`,
      ...this.joinHistory(parseSeq(params.get('since'))),
    })
    this.scheduleOnlineBroadcast()
    return response
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    if (typeof raw !== 'string' || raw.length > MAX_FRAME_LENGTH) return
    const att = ws.deserializeAttachment() as Attachment | null
    const frame = parseClientFrame(raw)
    if (!att || !frame) return
    if (frame.t === 'firework') return this.launchFirework(ws, att)
    const text = normalize(frame.text, LIMITS.messageMaxLength)
    if (!text) return

    const now = Date.now()
    if (!isOpen(this.hours, now)) return this.fail(ws, 'closed', '「透露」聊天室打烊中')
    const wait = att.lastSayAt + LIMITS.cooldownMs - now
    if (wait > 0) return this.fail(ws, 'cooldown', `发言太快了，${Math.ceil(wait / 1000)} 秒后再试`, wait)
    if (!this.ipLimiter.tryTake(att.ip, now)) return this.fail(ws, 'rate_limited', '同一网络发言太频繁，稍后再试')

    // Claim the cooldown before awaiting moderation so concurrent frames from this socket can't slip through.
    ws.serializeAttachment({ ...att, lastSayAt: now } satisfies Attachment)
    const verdict = await this.moderator.checkMessage(text, att.user)
    // The closing alarm may have cleared history while TMS was in flight.
    if (!isOpen(this.hours, Date.now())) return this.fail(ws, 'closed', '「透露」聊天室打烊中')

    if (verdict.action === 'shadow') {
      this.send(ws, { t: 'msg', msg: { seq: 0, ts: now, user: att.user, text } })
      log('shadow', att, text)
      return
    }
    if (!this.broadcastBucket.tryTake()) {
      ws.serializeAttachment(att satisfies Attachment)
      return this.fail(ws, 'busy', '人太多了，消息没挤进去，稍后再试')
    }
    const msg = this.store(now, att.user, verdict.action === 'mask' ? verdict.text : text)
    this.broadcast({ t: 'msg', msg })
    log(verdict.action, att, msg.text, msg.seq)
  }

  /** The sender sees it at once; the room does too, unless a crowd is queueing. */
  private launchFirework(ws: WebSocket, { user, ip }: Attachment) {
    const now = Date.now()
    if (!isOpen(this.hours, now)) return this.fail(ws, 'closed', '「透露」聊天室打烊中')
    if (!this.fireworkUserLimiter.tryTake(userId(user), now) || !this.fireworkIpLimiter.tryTake(ip, now)) {
      return this.fail(ws, 'rate_limited', '烟花放得太快了，稍后再试')
    }
    const firework: Firework = { user, seed: Math.floor(Math.random() * 2 ** 32) }
    this.send(ws, { t: 'fireworks', list: [firework] })
    if (!this.fireworkQueue.has(userId(user))) this.fireworkQueue.set(userId(user), firework)
    if (this.fireworkTimer === undefined) this.flushFireworks()
  }

  /** Shows the room the next batch, and keeps going until the queue is empty. */
  private flushFireworks() {
    this.fireworkTimer = undefined
    if (!isOpen(this.hours, Date.now())) this.fireworkQueue.clear()
    if (this.fireworkQueue.size === 0) return
    const batch = new Map([...this.fireworkQueue].slice(0, FIREWORK_BATCH_SIZE))
    for (const id of batch.keys()) this.fireworkQueue.delete(id)
    const list = [...batch.values()]
    // Senders have already seen their own.
    this.broadcast({ t: 'fireworks', list }, (user) =>
      batch.has(userId(user)) ? { t: 'fireworks', list: list.filter((f) => f !== batch.get(userId(user))) } : null,
    )
    this.fireworkTimer = setTimeout(() => this.flushFireworks(), FIREWORK_BATCH_MS)
  }

  async webSocketClose(ws: WebSocket, code: number): Promise<void> {
    closeQuietly(ws, code)
    this.scheduleOnlineBroadcast()
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    closeQuietly(ws, 1011)
    this.scheduleOnlineBroadcast()
  }

  /** Fires at every open/close transition: clears history on close and tells clients. */
  async alarm(): Promise<void> {
    const phase = this.phase(Date.now())
    if (!phase.open) this.ctx.storage.sql.exec('DELETE FROM messages')
    this.broadcast({ t: 'status', ...phase })
    if (phase.nextChange !== null) await this.ctx.storage.setAlarm(phase.nextChange)
  }

  onlineCount(): number {
    return this.members().length
  }

  status(): RoomStatus {
    return {
      online: this.onlineCount(),
      ...this.phase(Date.now()),
      hours: describeOpenHours(this.hours),
      timeZone: this.env.TIMEZONE,
    }
  }

  private phase(now: number): RoomPhase {
    return {
      open: isOpen(this.hours, now),
      lastChange: previousTransition(this.hours, now),
      nextChange: nextTransition(this.hours, now),
    }
  }

  history(before: number | null, limit: number): HistoryPage {
    const n = Math.min(Math.max(1, Math.floor(limit) || 1), LIMITS.historyPageSize)
    const sql = this.ctx.storage.sql
    const rows =
      before === null
        ? sql.exec<MessageRow>('SELECT * FROM messages ORDER BY seq DESC LIMIT ?', n + 1).toArray()
        : sql.exec<MessageRow>('SELECT * FROM messages WHERE seq < ? ORDER BY seq DESC LIMIT ?', before, n + 1).toArray()
    return { messages: rows.slice(0, n).reverse().map(toMessage), hasMore: rows.length > n }
  }

  getKeywords(): string[] {
    return this.keywords
  }

  /** Replaces the blocked-keyword list; takes effect immediately. */
  setKeywords(words: string[]): string[] {
    const sql = this.ctx.storage.sql
    this.ctx.storage.transactionSync(() => {
      sql.exec('DELETE FROM keywords')
      for (const word of words) sql.exec('INSERT OR IGNORE INTO keywords (word) VALUES (?)', word)
    })
    this.keywords = this.readKeywords()
    return this.keywords
  }

  private readKeywords(): string[] {
    return this.ctx.storage.sql
      .exec<{ word: string }>('SELECT word FROM keywords ORDER BY word')
      .toArray()
      .map((r) => r.word)
  }

  /** Admin removal; returns false when the message no longer exists. */
  deleteMessage(seq: number): boolean {
    const deleted = this.ctx.storage.sql.exec('DELETE FROM messages WHERE seq = ?', seq).rowsWritten > 0
    if (deleted) this.broadcast({ t: 'del', seq })
    return deleted
  }

  private joinHistory(since: number | null): Pick<Extract<ServerFrame, { t: 'welcome' }>, 'history' | 'hasMore' | 'replace'> {
    const sql = this.ctx.storage.sql
    if (since !== null && since <= this.lastAssignedSeq()) {
      const rows = sql
        .exec<MessageRow>('SELECT * FROM messages WHERE seq > ? ORDER BY seq LIMIT ?', since, REPLAY_LIMIT + 1)
        .toArray()
      if (rows.length <= REPLAY_LIMIT) return { history: rows.map(toMessage), hasMore: false, replace: false }
    }
    const page = this.history(null, LIMITS.historyOnJoin)
    return { history: page.messages, hasMore: page.hasMore, replace: true }
  }

  /** Highest seq ever assigned; survives the nightly clear because of AUTOINCREMENT. */
  private lastAssignedSeq(): number {
    const row = this.ctx.storage.sql
      .exec<{ seq: number }>("SELECT seq FROM sqlite_sequence WHERE name = 'messages'")
      .toArray()[0]
    return row?.seq ?? 0
  }

  private store(ts: number, user: ChatUser, text: string): ChatMessage {
    const sql = this.ctx.storage.sql
    const { seq } = sql
      .exec<{ seq: number }>(
        'INSERT INTO messages (ts, name, suffix, color, text) VALUES (?, ?, ?, ?, ?) RETURNING seq',
        ts,
        user.name,
        user.suffix,
        user.color,
        text,
      )
      .one()
    if (++this.insertsSinceTrim >= TRIM_EVERY_INSERTS) {
      this.insertsSinceTrim = 0
      sql.exec('DELETE FROM messages WHERE seq <= ?', seq - MAX_STORED_MESSAGES)
    }
    return { seq, ts, user, text }
  }

  /** Clears leftovers while closed (e.g. after OPEN_HOURS changed) and arms the open/close alarm if missing. */
  private async ensureSchedule(): Promise<void> {
    if (!this.hours) return
    const now = Date.now()
    if (!isOpen(this.hours, now)) this.ctx.storage.sql.exec('DELETE FROM messages')
    if ((await this.ctx.storage.getAlarm()) !== null) return
    const next = nextTransition(this.hours, now)
    if (next !== null) await this.ctx.storage.setAlarm(next)
  }

  /** Joined sockets (those carrying an attachment). */
  private members(): Member[] {
    const members: Member[] = []
    for (const ws of this.ctx.getWebSockets()) {
      const att = ws.deserializeAttachment() as Attachment | null
      if (att) members.push({ ws, att })
    }
    return members
  }

  private scheduleOnlineBroadcast() {
    if (this.onlineTimer !== undefined) return
    this.onlineTimer = setTimeout(() => {
      this.onlineTimer = undefined
      this.broadcast({ t: 'online', count: this.onlineCount() })
    }, ONLINE_BROADCAST_DELAY_MS)
  }

  /** `override` may return a different frame for some users. */
  private broadcast(frame: ServerFrame, override?: (user: ChatUser) => ServerFrame | null) {
    const data = JSON.stringify(frame)
    for (const { ws, att } of this.members()) {
      const own = override?.(att.user)
      try {
        ws.send(own ? JSON.stringify(own) : data)
      } catch {
        // Socket is closing; webSocketClose will clean it up.
      }
    }
  }

  private send(ws: WebSocket, frame: ServerFrame) {
    try {
      ws.send(JSON.stringify(frame))
    } catch {
      // Socket is closing.
    }
  }

  private fail(ws: WebSocket, code: ErrorCode, message: string, retryAfterMs?: number) {
    this.send(ws, { t: 'error', code, message, retryAfterMs })
  }
}

const userId = (user: ChatUser) => `${user.name}#${user.suffix}`

function log(action: string, att: Attachment, text: string, seq?: number) {
  console.log(JSON.stringify({ evt: 'say', action, seq, ip: att.ip, user: userId(att.user), text }))
}

function normalize(raw: string, maxLength: number): string {
  const cleaned = raw.replace(/\s+/g, ' ').replace(UNSAFE_CHARS, '').trim()
  return Array.from(cleaned).slice(0, maxLength).join('').trim()
}

function resolveName(raw: string | null): string {
  const name = normalize(raw ?? '', LIMITS.nameMaxLength)
  return Object.hasOwn(RESERVED_NAMES, name.toLowerCase()) ? RESERVED_FALLBACK : name
}

function pickSuffix(name: string, requested: string | null, peers: Member[]): string {
  const taken = new Set(peers.filter((p) => p.att.user.name === name).map((p) => p.att.user.suffix))
  if (requested && /^\d{4}$/.test(requested) && !taken.has(requested)) return requested
  let suffix: string
  let attempts = 0
  do {
    suffix = Math.floor(Math.random() * 10_000)
      .toString()
      .padStart(4, '0')
  } while (taken.has(suffix) && ++attempts < 20)
  return suffix
}

function pickColor(requested: string | null): number {
  const n = requested ? Number(requested) : Number.NaN
  return Number.isInteger(n) && n >= 0 && n < NAME_COLOR_COUNT ? n : Math.floor(Math.random() * NAME_COLOR_COUNT)
}

function parseSeq(value: string | null): number | null {
  if (!value) return null
  const n = Number(value)
  return Number.isSafeInteger(n) && n >= 0 ? n : null
}

function parseClientFrame(raw: string): ClientFrame | null {
  try {
    const frame = JSON.parse(raw) as { t?: unknown; text?: unknown } | null
    if (frame?.t === 'firework') return { t: 'firework' }
    return frame?.t === 'say' && typeof frame.text === 'string' ? { t: 'say', text: frame.text } : null
  } catch {
    return null
  }
}

function toMessage(row: MessageRow): ChatMessage {
  return { seq: row.seq, ts: row.ts, user: { name: row.name, suffix: row.suffix, color: row.color }, text: row.text }
}

function closeQuietly(ws: WebSocket, code: number) {
  try {
    // 1005/1006/1015 are reserved and cannot be sent back.
    ws.close(code === 1000 || (code >= 3000 && code <= 4999) ? code : 1000)
  } catch {
    // Already closed.
  }
}
