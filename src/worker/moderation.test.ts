import { afterEach, describe, expect, mock, spyOn, test } from 'bun:test'
import { createModerator } from './moderation'
import { createTmsCheck } from './tms'

const user = { name: '小明', suffix: '0123', color: 0 }
const config = {
  TMS_SECRET_ID: 'test-id',
  TMS_SECRET_KEY: 'test-key',
  TMS_ENDPOINT: 'tms.tencentcloudapi.com',
  TMS_BIZ_TYPE: 'chat',
}

afterEach(() => mock.restore())

describe('moderation', () => {
  test('local keywords take priority, including live edits, without calling TMS', async () => {
    const check = mock(async () => true)
    let keywords = ['spam']
    const moderator = createModerator(() => keywords, check)
    expect(await moderator.allowName('Spam!')).toBe(false)
    expect(await moderator.checkMessage('SPAM', user)).toEqual({ action: 'shadow' })
    keywords = ['newword']
    expect(await moderator.checkMessage('newWord', user)).toEqual({ action: 'shadow' })
    expect(check).not.toHaveBeenCalled()
    expect(await moderator.checkMessage('SPAM', user)).toEqual({ action: 'pass' })
    expect(check).toHaveBeenCalledTimes(1)
  })

  test('TMS checks every name, including the fallback name and single characters', async () => {
    const check = mock(async (_text: string) => false)
    const moderator = createModerator(() => [], check)
    for (const name of ['一', '胡萝卜', '🎄']) {
      expect(await moderator.allowName(name)).toBe(false)
      expect(check).toHaveBeenCalledWith(name)
    }
  })

  test('TMS checks messages from two Unicode code points, local keywords apply even to one', async () => {
    const check = mock(async (_text: string) => false)
    const moderator = createModerator(() => ['禁'], check)
    expect(await moderator.checkMessage('禁', user)).toEqual({ action: 'shadow' })
    for (const text of ['一', '🎄', '!']) {
      expect(await moderator.checkMessage(text, user)).toEqual({ action: 'pass' })
    }
    expect(check).not.toHaveBeenCalled()
    for (const text of ['你好', '🎄!', '一二三', '一二三四']) {
      expect(await moderator.checkMessage(text, user)).toEqual({ action: 'mask', text: '***' })
      expect(check).toHaveBeenCalledWith(text)
    }
  })

  test('empty credentials leave keyword filtering active', async () => {
    const check = createTmsCheck({ ...config, TMS_SECRET_ID: '', TMS_SECRET_KEY: '' })
    expect(check).toBeUndefined()
    const moderator = createModerator(() => ['bad'], check)
    expect(await moderator.allowName('bad')).toBe(false)
    expect(await moderator.checkMessage('hello', user)).toEqual({ action: 'pass' })
  })

  for (const suggestion of ['Pass', 'Review', 'Block']) {
    test(`TMS ${suggestion} for names and messages`, async () => {
      const check = createTmsCheck(config, async () => Response.json({ Response: { Suggestion: suggestion } }))
      const moderator = createModerator(() => [], check)
      expect(await moderator.allowName(user.name)).toBe(suggestion === 'Pass')
      expect(await moderator.checkMessage('测试消息', user)).toEqual(
        suggestion === 'Pass' ? { action: 'pass' } : { action: 'mask', text: '***' },
      )
    })
  }
})

describe('Tencent TextModeration', () => {
  test('logs only the first request ID per decision, never the submitted text', async () => {
    const info = spyOn(console, 'info').mockImplementation(() => {})
    const check = createTmsCheck(config, async () =>
      Response.json({ Response: { Suggestion: 'Pass', RequestId: 'example-id' } }),
    )!
    await check('private name')
    await check('private text')
    expect(info.mock.calls).toEqual([['[TMS]', 'Pass', 'example-id']])
  })

  test('sends UTF-8 Base64 and signs the exact body using TC3', async () => {
    spyOn(Date, 'now').mockReturnValue(1704067200000)
    const send = mock(async (_request: Request) => Response.json({ Response: { Suggestion: 'Pass' } }))
    const check = createTmsCheck(config, send)!
    expect(await check('你好🎄')).toBe(true)
    const request = send.mock.calls[0][0]
    expect(request.method).toBe('POST')
    expect(request.url).toBe('https://tms.tencentcloudapi.com/')
    expect(request.redirect).toBe('manual')
    expect(request.headers.get('X-TC-Action')).toBe('TextModeration')
    expect(request.headers.get('X-TC-Region')).toBe('ap-shanghai')
    expect(request.headers.get('X-TC-Version')).toBe('2020-12-29')
    expect(request.headers.get('X-TC-Timestamp')).toBe('1704067200')
    expect(request.headers.get('Content-Type')).toBe('application/json; charset=utf-8')
    expect(await request.json()).toEqual({ Content: '5L2g5aW98J+OhA==', BizType: 'chat' })
    // Fixed reference computed independently using node:crypto.
    expect(request.headers.get('Authorization')).toBe(
      'TC3-HMAC-SHA256 Credential=test-id/2024-01-01/tms/tc3_request, SignedHeaders=content-type;host;x-tc-action, ' +
        'Signature=f0ea45d51c10eebc6d284f128f569fc9a13dfc113e7559451c62c7343129539d',
    )
  })

  test('omits an empty BizType', async () => {
    const send = mock(async (_request: Request) => Response.json({ Response: { Suggestion: 'Pass' } }))
    await createTmsCheck({ ...config, TMS_BIZ_TYPE: '' }, send)!('test')
    expect(await send.mock.calls[0][0].json()).toEqual({ Content: 'dGVzdA==' })
  })

  test('falls back to local checks on service failures without logging submitted text', async () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => {})
    for (const send of [
      async () => new Response(null, { status: 503 }),
      async () => new Response('not json'),
      async () => Response.json({ Response: { Error: { Code: 'AuthFailure', Message: 'private text' } } }),
      async () => Response.json({ Response: { Suggestion: 'Unknown' } }),
      async () => {
        throw new DOMException('private text', 'TimeoutError')
      },
    ]) {
      expect(await createTmsCheck(config, send)!('private text')).toBe(true)
    }
    expect(warn).toHaveBeenCalledTimes(5)
    expect(JSON.stringify(warn.mock.calls)).not.toContain('private text')
  })
})
