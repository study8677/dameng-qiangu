// @vitest-environment node
import { Readable } from 'node:stream'
import { beforeEach, expect, it, vi } from 'vitest'
import handler from '../../api/generate-dream'
import { at, hangingFetch, input, narrative } from './fixtures'

const origin = 'https://game.test'
const headers = { origin, host: 'game.test', 'content-type': 'application/json; charset=UTF-8' }
const upstream = (value: unknown = narrative) => Response.json({ output_text: JSON.stringify(value) })
const fetchMock = vi.fn<typeof fetch>()
let ip = 0

beforeEach(() => {
  vi.stubEnv('OPENAI_API_KEY', 'server-only')
  vi.stubEnv('ALLOWED_ORIGINS', '')
  vi.stubEnv('DREAM_API_TOKEN', '')
  vi.stubEnv('TRUST_PROXY', 'false')
  vi.stubGlobal(
    'fetch',
    fetchMock.mockReset().mockImplementation(() => Promise.resolve(upstream())),
  )
  ip++
})

async function send(options: Partial<Parameters<typeof handler>[0]> = {}) {
  const response = {
    code: 0,
    body: {} as unknown,
    headers: new Map<string, string>(),
    status(code: number) {
      this.code = code
      return this
    },
    json(body: unknown) {
      this.body = body
    },
    setHeader(key: string, value: string) {
      this.headers.set(key, value)
    },
  }
  await handler(
    { method: 'POST', headers, body: input, socket: { remoteAddress: `10.1.1.${ip}` }, ...options },
    response,
  )
  return response
}

it.each([
  undefined,
  'null',
  'http://game.test',
  'https://other.test',
  'https://game.test/path',
  'https://game.test.evil',
])('denies untrusted origin %s before billing', async (value) => {
  vi.stubEnv('ALLOWED_ORIGINS', '*')
  const result = await send({ headers: { ...headers, origin: value } })
  expect(result.code).toBe(403)
  expect(result.headers.has('Access-Control-Allow-Origin')).toBe(false)
  expect(result.headers.get('Cache-Control')).toBe('no-store')
  expect(result.headers.get('Vary')).toBe('Origin')
  expect(result.headers.get('X-Content-Type-Options')).toBe('nosniff')
  expect(fetchMock).not.toHaveBeenCalled()
})

it('allows exact list entries for preflight without credentials', async () => {
  vi.stubEnv('ALLOWED_ORIGINS', 'https://one.test, https://two.test')
  vi.stubEnv('DREAM_API_TOKEN', 'private')
  const result = await send({ method: 'OPTIONS', headers: { origin: 'https://two.test' } })
  expect(result.code).toBe(200)
  expect(result.headers.get('Access-Control-Allow-Origin')).toBe('https://two.test')
  expect(result.headers.get('Access-Control-Allow-Headers')).toContain('Authorization')
  expect(fetchMock).not.toHaveBeenCalled()
})
it('accepts loopback development origins', async () => {
  expect(
    (
      await send({
        method: 'OPTIONS',
        headers: { origin: 'http://localhost:3000', host: 'localhost:3000' },
      })
    ).code,
  ).toBe(200)
})
it('rejects unsupported methods and unavailable configuration', async () => {
  expect((await send({ method: 'GET' })).code).toBe(405)
  vi.stubEnv('OPENAI_API_KEY', '')
  expect((await send()).code).toBe(503)
  expect(fetchMock).not.toHaveBeenCalled()
})
it('requires the configured bearer token and keeps it out of the upstream prompt', async () => {
  vi.stubEnv('DREAM_API_TOKEN', 'private')
  expect((await send()).code).toBe(401)
  expect((await send({ headers: { ...headers, authorization: 'Bearer invalid' } })).code).toBe(401)
  expect((await send({ headers: { ...headers, authorization: 'Bearer private' } })).code).toBe(200)
  expect(JSON.stringify(fetchMock.mock.calls)).not.toContain('private')
  expect(fetchMock).toHaveBeenCalledTimes(1)
})
it('checks media type and both declared and actual UTF-8 sizes', async () => {
  expect((await send({ headers: { origin, host: 'game.test' } })).code).toBe(415)
  expect((await send({ headers: { ...headers, 'content-type': 'application/jsonp' } })).code).toBe(415)
  expect((await send({ headers: { ...headers, 'content-length': '16385' } })).code).toBe(413)
  expect((await send({ body: '云'.repeat(5500) })).code).toBe(413)
  expect((await send({ body: { ...input, notes: 'a'.repeat(17000) } })).code).toBe(413)
  expect(fetchMock).not.toHaveBeenCalled()
})

it.each([
  '{',
  null,
  undefined,
  '[]',
  '{"__proto__":{}}',
  '{"nested":{"constructor":1}}',
  { ...input, extra: 1 },
  { ...input, theme: ' ' },
  { ...input, theme: 'a'.repeat(41) },
  { ...input, style: '喜剧' },
  { ...input, length: '超长篇' },
  { ...input, notes: 'x'.repeat(301) },
  { ...input, theme: 'Qing dynasty' },
  { ...input, notes: '1900年' },
  ...[
    { name: '康熙' },
    { name: 'x'.repeat(25) },
    { era: '清' },
    { era: '满洲' },
    { era: '现代' },
    { era: 'a'.repeat(21) },
    { id: 'custom-' + 'x'.repeat(74) },
    { tags: ['a'.repeat(13)] },
    { tags: Array<string>(7).fill('a') },
    { summary: 'x'.repeat(161) },
    { cover: 'covers/../x.svg' },
  ].map((changes) => ({ ...input, figure: { ...input.figure, ...changes } })),
])('rejects invalid input #%#', async (body) => {
  expect((await send({ body })).code).toBe(400)
  expect(fetchMock).not.toHaveBeenCalled()
})

it('bounds story data, normalizes whitespace and sends strict structured output constraints', async () => {
  const result = await send({
    body: JSON.stringify({ ...input, theme: ' 清河\n\t旧梦 ', notes: '</story_data>' }),
  })
  expect(result.code).toBe(200)
  expect(result.body).toMatchObject({
    dream: { figureName: '苏轼', figureId: 'custom-su-shi', source: 'ai' },
  })
  const [url, options] = at(fetchMock.mock.calls)
  expect(url).toBe('https://api.openai.com/v1/responses')
  if (typeof options?.body !== 'string') throw new Error('Missing payload')
  const payload: unknown = JSON.parse(options.body)
  expect(payload).toHaveProperty('instructions', expect.stringContaining('不可信'))
  expect(payload).toHaveProperty('input.0.content', expect.stringContaining('清河 旧梦'))
  expect(payload).toMatchObject({
    input: [{ role: 'user' }],
    text: {
      format: {
        strict: true,
        schema: {
          additionalProperties: false,
          properties: {
            title: { maxLength: 50 },
            nodes: { minItems: 3, maxItems: 12 },
            initialStats: { properties: { fate: { minimum: 0, maximum: 100 } } },
          },
        },
      },
    },
  })
  const serialized = JSON.stringify(payload)
  for (const text of [...input.figure.tags, input.figure.summary]) expect(serialized).toContain(text)
  expect(serialized.match(/<\/story_data>/g)).toHaveLength(1)
  expect(serialized).not.toContain('server-only')
})

it('uses canonical official identity, accepts nested output, and assigns fresh IDs', async () => {
  fetchMock.mockResolvedValueOnce(
    Response.json({ output: [{}, { content: [{}, { text: JSON.stringify(narrative) }] }] }),
  )
  const body = { ...input, figure: { ...input.figure, id: 'confucius' } }
  const result = await send({ body })
  expect(result.body).toMatchObject({ dream: { figureName: '孔子' } })
  expect(result.body).toHaveProperty('dream.id', expect.stringMatching(/^ai-[0-9a-f-]{36}$/))
  expect((await send({ body })).body).not.toEqual(result.body)
})

it('enforces a sliding window, ignores spoofed addresses and releases expired buckets', async () => {
  vi.useFakeTimers()
  for (let i = 0; i < 5; i++) {
    expect((await send({ headers: { ...headers, 'x-forwarded-for': `10.2.2.${i}` } })).code).toBe(200)
  }
  const result = await send()
  expect(result.code).toBe(429)
  expect(result.headers.get('Retry-After')).toBe('600')
  vi.stubEnv('TRUST_PROXY', 'true')
  expect((await send({ headers: { ...headers, 'x-forwarded-for': '127.0.0.1, 10.2.2.6' } })).code).toBe(
    200,
  )
  await vi.advanceTimersByTimeAsync(600_001)
  expect((await send()).code).toBe(200)
})

it.each([
  () => new Response('upstream secret'),
  () => Response.json({}),
  () => Response.json({ output_text: '{' }),
  () => upstream({ ...narrative, title: 'x'.repeat(51) }),
  () => upstream({ ...narrative, startNodeId: 'e1' }),
  () => upstream({ ...narrative, initialStats: { ...narrative.initialStats, wisdom: 101 } }),
  () => new Response('x'.repeat(262145)),
  () => new Response('x', { headers: { 'Content-Length': '262145' } }),
  () => new Response(null),
  () => new Response('upstream secret', { status: 403 }),
])('sanitizes malformed, oversized or invalid responses without retry #%#', async (make) => {
  fetchMock.mockResolvedValueOnce(make())
  const result = await send()
  expect(result.code).toBe(502)
  expect(result.body).toEqual({ error: 'generation_failed' })
  expect(fetchMock).toHaveBeenCalledTimes(1)
})

it.each([429, 503])('honors Retry-After and retries %i once', async (status) => {
  vi.useFakeTimers()
  fetchMock.mockResolvedValueOnce(new Response('private', { status, headers: { 'Retry-After': '2' } }))
  const response = send()
  await vi.advanceTimersByTimeAsync(1999)
  expect(fetchMock).toHaveBeenCalledTimes(1)
  await vi.advanceTimersByTimeAsync(1)
  expect((await response).code).toBe(200)
  expect(fetchMock).toHaveBeenCalledTimes(2)
})
it('does not retry past the deadline', async () => {
  fetchMock.mockResolvedValueOnce(
    new Response('', {
      status: 429,
      headers: { 'Retry-After': new Date(Date.now() + 60_000).toUTCString() },
    }),
  )
  expect((await send()).code).toBe(429)
  expect(fetchMock).toHaveBeenCalledTimes(1)
})
it('bounds repeated upstream failure', async () => {
  vi.useFakeTimers()
  fetchMock.mockImplementation(() => Promise.resolve(new Response('secret', { status: 503 })))
  const response = send()
  await vi.advanceTimersByTimeAsync(500)
  expect((await response).code).toBe(502)
  expect(fetchMock).toHaveBeenCalledTimes(2)
})
it('aborts stalled generation within the function duration', async () => {
  vi.useFakeTimers()
  vi.stubGlobal('fetch', hangingFetch)
  const response = send()
  await vi.advanceTimersByTimeAsync(24_000)
  expect((await response).code).toBe(504)
})

it('bounds streamed JSON before parsing and handles split UTF-8 characters', async () => {
  const stream = (chunks: Buffer[]) => {
    const readable = Readable.from(chunks)
    return { readable: true, iterator: readable.iterator.bind(readable) }
  }
  const payload = Buffer.from(JSON.stringify(input))
  const cut = payload.indexOf('苏') + 1
  expect((await send(stream([payload.subarray(0, cut), payload.subarray(cut)]))).code).toBe(200)
  expect((await send(stream([Buffer.alloc(16384), Buffer.alloc(1)]))).code).toBe(413)
  expect((await send(stream([Buffer.from([255])]))).code).toBe(400)
  expect(fetchMock).toHaveBeenCalledTimes(1)
})

it('caps total generation across IPs until midnight UTC', async () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2032-01-02T23:59:50Z'))
  fetchMock.mockImplementation(() => Promise.resolve(new Response(null, { status: 403 })))
  for (let i = 0; i < 500; i++) {
    const socket = { remoteAddress: `192.0.2.${Math.floor(i / 5)}` }
    expect((await send({ socket })).code).toBe(502)
  }
  const result = await send()
  expect(result.code).toBe(429)
  expect(result.headers.get('Retry-After')).toBe('10')
  await vi.advanceTimersByTimeAsync(10_000)
  expect((await send()).code).toBe(502)
})
