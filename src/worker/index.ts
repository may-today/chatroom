import { LIMITS } from '../shared/protocol'
import { parseKeywords } from './moderation'
import { ChatRoom } from './room'
import { TOULOU_TEXT } from './toulou'

export { ChatRoom }

const NO_STORE = { 'Cache-Control': 'no-store' }

export default {
  async fetch(request, env, ctx): Promise<Response> {
    const { pathname, searchParams } = new URL(request.url)
    const room = ctx.exports.ChatRoom.getByName('main')

    if (pathname === '/api/ws') {
      if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
        return new Response('Expected WebSocket upgrade', { status: 426 })
      }
      return room.fetch(request)
    }
    if (pathname === '/api/online' && request.method === 'GET') {
      return Response.json({ online: await room.onlineCount() }, { headers: NO_STORE })
    }
    if (pathname === '/api/history' && request.method === 'GET') {
      const before = Number(searchParams.get('before'))
      const limit = Number(searchParams.get('limit') ?? LIMITS.historyPageSize)
      const page = await room.history(Number.isSafeInteger(before) && before > 0 ? before : null, limit)
      return Response.json(page, { headers: NO_STORE })
    }
    if (pathname === '/toulou') {
      return new Response(TOULOU_TEXT, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
    }

    if (pathname.startsWith('/api/admin/')) {
      // An empty token must never authorize "Bearer ".
      if (!env.ADMIN_TOKEN || !isAuthorized(request, env.ADMIN_TOKEN)) {
        return new Response('Unauthorized', { status: 401 })
      }
      if (pathname === '/api/admin/keywords') {
        if (request.method === 'GET') return keywordList(await room.getKeywords())
        if (request.method === 'PUT') return keywordList(await room.setKeywords(parseKeywords(await request.text())))
      }
      const message = /^\/api\/admin\/messages\/(\d+)$/.exec(pathname)
      if (message && request.method === 'DELETE') {
        const deleted = await room.deleteMessage(Number(message[1]))
        return new Response(null, { status: deleted ? 204 : 404 })
      }
    }

    return new Response('Not Found', { status: 404 })
  },
} satisfies ExportedHandler<Env>

function keywordList(words: string[]): Response {
  return new Response(words.map((w) => `${w}\n`).join(''), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', ...NO_STORE },
  })
}

function isAuthorized(request: Request, token: string): boolean {
  const encoder = new TextEncoder()
  const given = encoder.encode(request.headers.get('Authorization') ?? '')
  const expected = encoder.encode(`Bearer ${token}`)
  return given.byteLength === expected.byteLength && crypto.subtle.timingSafeEqual(given, expected)
}
