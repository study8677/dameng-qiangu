import { parseJson } from './json.js'

export class HttpError extends Error {
  readonly status: number
  constructor(status: number) {
    super('Request failed')
    this.status = status
  }
}

function pause(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    signal.throwIfAborted()
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', abort)
      resolve()
    }, ms)
    function abort() {
      clearTimeout(timer)
      reject(new Error('Aborted'))
    }
    signal.addEventListener('abort', abort, { once: true })
  })
}

async function readBody(response: Response, maxBytes: number) {
  if (Number(response.headers.get('content-length')) > maxBytes) {
    await response.body?.cancel()
    throw new RangeError()
  }
  const reader = response.body?.getReader()
  if (!reader) throw new Error('Missing response')
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let raw = ''
  let bytes = 0
  for (;;) {
    const chunk = await reader.read()
    if (chunk.done) return parseJson(raw + decoder.decode())
    bytes += chunk.value.byteLength
    if (bytes > maxBytes) {
      await reader.cancel()
      throw new RangeError()
    }
    raw += decoder.decode(chunk.value, { stream: true })
  }
}

export async function postJson(
  url: string,
  payload: unknown,
  options: {
    timeout: number
    maxBytes: number
    signal?: AbortSignal
    token?: string
  },
) {
  const controller = new AbortController()
  const signal = options.signal
    ? AbortSignal.any([options.signal, controller.signal])
    : controller.signal
  const deadline = Date.now() + options.timeout
  const timer = setTimeout(() => controller.abort(), options.timeout)
  try {
    const headers = new Headers({ 'Content-Type': 'application/json' })
    if (options.token) headers.set('Authorization', `Bearer ${options.token}`)
    const body = JSON.stringify(payload)
    for (let attempt = 0; ; attempt++) {
      signal.throwIfAborted()
      let response: Response
      try {
        response = await fetch(url, {
          method: 'POST',
          headers,
          body,
          signal,
          redirect: 'error',
          referrerPolicy: 'strict-origin',
        })
      } catch (error) {
        if (attempt || signal.aborted || !(error instanceof TypeError)) throw error
        await pause(300, signal)
        continue
      }
      if (response.ok) return await readBody(response, options.maxBytes)
      await response.body?.cancel()
      const { status } = response
      const retry = response.headers.get('retry-after')
      const delay =
        retry && !Number.isFinite(Number(retry)) ? Date.parse(retry) - Date.now() : Number(retry) * 1000
      const wait = Math.max(300, delay || 0)
      if (attempt || (status !== 429 && status < 500) || Date.now() + wait >= deadline)
        throw new HttpError(status)
      await pause(wait, signal)
    }
  } catch (error) {
    if (controller.signal.aborted) throw new HttpError(504)
    throw error
  } finally {
    clearTimeout(timer)
  }
}
