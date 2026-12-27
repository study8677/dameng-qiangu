import { beforeEach, expect, it, vi } from 'vitest'
import { generateDream } from '../../src/lib/aiClient'
import { at, dream, hangingFetch, input } from './fixtures'

const fetchMock = vi.fn<typeof fetch>()
beforeEach(() => {
  vi.stubEnv('VITE_AI_PROXY_URL', '')
  vi.stubGlobal('fetch', fetchMock.mockReset().mockResolvedValue(Response.json({ dream })))
})

it('posts normalized creation fields to the default endpoint', async () => {
  expect(await generateDream(input)).toEqual(dream)
  const [url, request] = at(fetchMock.mock.calls)
  expect(url).toBe('/api/generate-dream')
  if (typeof request?.body !== 'string') throw new Error('Missing payload')
  expect(JSON.parse(request.body)).toEqual(input)
  expect(new Headers(request.headers).has('Authorization')).toBe(false)
})
it('uses the configured endpoint and optional bearer', async () => {
  vi.stubEnv('VITE_AI_PROXY_URL', 'https://proxy.test/dream')
  await generateDream(input, { token: 'private' })
  const [url, request] = at(fetchMock.mock.calls)
  expect(url).toBe('https://proxy.test/dream')
  expect(new Headers(request?.headers).get('Authorization')).toBe('Bearer private')
  expect(request?.body).not.toContain('private')
})
it('validates creation before posting', async () => {
  await expect(generateDream({ ...input, theme: '' })).rejects.toThrow('设定')
  expect(fetchMock).not.toHaveBeenCalled()
})
it.each([
  new Response('<html>private</html>'),
  Response.json({ error: 'internal secret' }, { status: 404 }),
  Response.json({ dream: { ...dream, nodes: [] } }),
  Response.json({ dream: { ...dream, startNodeId: 'e3' } }),
  new Response('x'.repeat(131073)),
])('never returns invalid data or upstream errors #%#', async (response) => {
  fetchMock.mockResolvedValueOnce(response)
  await expect(generateDream(input)).rejects.toThrow('保存本地样例')
  expect(fetchMock).toHaveBeenCalledTimes(1)
})
it.each([
  [401, '访问令牌'],
  [429, '过于频繁'],
  [504, '超时'],
] as const)('maps %i safely', async (status, message) => {
  fetchMock.mockResolvedValueOnce(new Response('secret', { status, headers: { 'Retry-After': '60' } }))
  await expect(generateDream(input)).rejects.toThrow(message)
})
it('retries a transient network error only once', async () => {
  vi.useFakeTimers()
  fetchMock.mockRejectedValueOnce(new TypeError('Network failed'))
  const response = generateDream(input)
  await vi.advanceTimersByTimeAsync(300)
  expect(await response).toEqual(dream)
  expect(fetchMock).toHaveBeenCalledTimes(2)
})
it('cancels during backoff', async () => {
  vi.useFakeTimers()
  fetchMock.mockResolvedValueOnce(new Response('busy', { status: 503 }))
  const controller = new AbortController()
  const result = generateDream(input, { signal: controller.signal })
  await vi.advanceTimersByTimeAsync(100)
  controller.abort()
  await expect(result).rejects.toThrow('取消')
  expect(fetchMock).toHaveBeenCalledTimes(1)
  expect(vi.getTimerCount()).toBe(0)
})
it('honors external cancellation and timeouts', async () => {
  vi.useFakeTimers()
  vi.stubGlobal('fetch', hangingFetch)
  const controller = new AbortController()
  const result = generateDream(input, { signal: controller.signal })
  controller.abort()
  await expect(result).rejects.toThrow('取消')
  const check = expect(generateDream(input)).rejects.toThrow('超时')
  await vi.advanceTimersByTimeAsync(35000)
  await check
})
