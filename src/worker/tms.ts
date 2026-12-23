const encoder = new TextEncoder()
const CONTENT_TYPE = 'application/json; charset=utf-8'
const ACTION = 'TextModeration'
const SIGNED_HEADERS = 'content-type;host;x-tc-action'
const TIMEOUT_MS = 3000

type TmsConfig = Pick<Env, 'TMS_SECRET_ID' | 'TMS_SECRET_KEY' | 'TMS_ENDPOINT' | 'TMS_BIZ_TYPE'>
type TmsResult = { Response?: { Suggestion?: string; Error?: { Code?: string }; RequestId?: string } }

function hex(bytes: ArrayBuffer): string {
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('')
}

async function sha256(value: string): Promise<string> {
  return hex(await crypto.subtle.digest('SHA-256', encoder.encode(value)))
}

async function hmac(key: BufferSource, value: string): Promise<ArrayBuffer> {
  const hmacKey = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return crypto.subtle.sign('HMAC', hmacKey, encoder.encode(value))
}

// Tencent Cloud API 3.0 (TC3). Sign the exact JSON bytes sent over the wire.
// https://cloud.tencent.com/document/product/1124/100982
async function authorization(env: TmsConfig, body: string, timestamp: number): Promise<string> {
  const date = new Date(timestamp * 1000).toISOString().slice(0, 10)
  const scope = `${date}/tms/tc3_request`
  const headers = `content-type:${CONTENT_TYPE}\nhost:${env.TMS_ENDPOINT}\nx-tc-action:${ACTION.toLowerCase()}\n`
  const canonical = `POST\n/\n\n${headers}\n${SIGNED_HEADERS}\n${await sha256(body)}`
  const toSign = `TC3-HMAC-SHA256\n${timestamp}\n${scope}\n${await sha256(canonical)}`
  const dateKey = await hmac(encoder.encode(`TC3${env.TMS_SECRET_KEY}`), date)
  const serviceKey = await hmac(dateKey, 'tms')
  const signingKey = await hmac(serviceKey, 'tc3_request')
  const signature = hex(await hmac(signingKey, toSign))
  return `TC3-HMAC-SHA256 Credential=${env.TMS_SECRET_ID}/${scope}, SignedHeaders=${SIGNED_HEADERS}, Signature=${signature}`
}

/** Keep local moderation active if TMS is unconfigured or temporarily unavailable. */
export function createTmsCheck(env: TmsConfig, send: (request: Request) => Promise<Response> = fetch) {
  if (!env.TMS_SECRET_ID || !env.TMS_SECRET_KEY) {
    if (env.TMS_SECRET_ID || env.TMS_SECRET_KEY) console.warn('[TMS] Incomplete credentials, using keywords only')
    return undefined
  }

  // Record one example of each decision per room instance without logging the submitted text.
  const seen = new Set<string>()
  return async (text: string): Promise<boolean> => {
    try {
      const body = JSON.stringify({
        Content: btoa(String.fromCharCode(...encoder.encode(text))),
        BizType: env.TMS_BIZ_TYPE || undefined,
      })
      const timestamp = Math.floor(Date.now() / 1000)
      const request = new Request(`https://${env.TMS_ENDPOINT}/`, {
        method: 'POST',
        headers: {
          Authorization: await authorization(env, body, timestamp),
          'Content-Type': CONTENT_TYPE,
          'X-TC-Action': ACTION,
          'X-TC-Version': '2020-12-29',
          'X-TC-Region': 'ap-shanghai',
          'X-TC-Timestamp': String(timestamp),
        },
        body,
        signal: AbortSignal.timeout(TIMEOUT_MS),
        redirect: 'manual',
      })
      const response = await send(request)
      const result = response.ok ? (await response.json<TmsResult>()).Response : undefined
      const suggestion = result?.Suggestion
      if (!result?.Error && (suggestion === 'Pass' || suggestion === 'Review' || suggestion === 'Block')) {
        if (result?.RequestId && !seen.has(suggestion)) {
          seen.add(suggestion)
          console.info('[TMS]', suggestion, result.RequestId)
        }
        return suggestion === 'Pass'
      }
      console.warn('[TMS] Invalid response, using keywords only', response.status, result?.Error?.Code, result?.RequestId)
    } catch (error) {
      console.warn('[TMS] Request failed, using keywords only', error instanceof Error ? error.name : 'unknown')
    }
    return true
  }
}
