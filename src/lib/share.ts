import LZString from 'lz-string'
import type { DreamLevel } from '../types'
import { parseJson } from './json'
import { playableDreamSchema } from './schemas'

const maxEncoded = 24_000
const maxBytes = 64_000
const encoder = new TextEncoder()

export function encodeSharedDream(dream: DreamLevel) {
  const raw = JSON.stringify(dream)
  if (encoder.encode(raw).length > maxBytes) throw new RangeError('梦境过大。')
  const encoded = LZString.compressToEncodedURIComponent(raw)
  if (encoded.length > maxEncoded) throw new RangeError('分享链接过长。')
  return encoded
}

// Read the lz-string URI format in bounded steps. A post-decompression
// check alone would let the dictionary expand without an output budget.
function decompress(encoded: string) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+-'
  let cursor = 0
  function read(width: number) {
    let value = 0
    for (let bit = 0; bit < width; bit++, cursor++) {
      const digit = alphabet.indexOf(encoded.charAt(Math.floor(cursor / 6)))
      if (digit < 0 || cursor >= encoded.length * 6) throw new Error('Invalid stream')
      value |= ((digit >> (5 - (cursor % 6))) & 1) << bit
    }
    return value
  }

  // Codes 0 and 1 introduce literals, 2 ends the stream.
  const dictionary: string[] = ['', '', '']
  const chunks: string[] = []
  let previous = ''
  let size = 0
  for (;;) {
    const code = read(Math.ceil(Math.log2(dictionary.length + (previous ? 1 : 0))))
    if (code === 2) {
      const padding = encoded.length * 6 - cursor
      if (padding > 6 || read(padding) !== 0) throw new Error('Invalid padding')
      return chunks.join('')
    }
    let entry: string
    if (code < 2) {
      entry = String.fromCharCode(read(code ? 16 : 8))
      dictionary.push(entry)
    } else if (code === dictionary.length && previous) {
      entry = previous + previous.charAt(0)
    } else {
      entry = dictionary[code] ?? ''
      if (!entry) throw new Error('Invalid code')
    }
    size += entry.length
    if (size > maxBytes) throw new RangeError()
    if (previous) dictionary.push(previous + entry.charAt(0))
    previous = entry
    chunks.push(entry)
  }
}

export function decodeSharedDream(
  encoded: string,
): { ok: true; dream: DreamLevel } | { ok: false; error: string } {
  if (encoded.length > maxEncoded) return { ok: false, error: '分享链接过长。' }
  try {
    const raw = decompress(encoded)
    if (encoder.encode(raw).length > maxBytes) throw new RangeError()
    const parsed = playableDreamSchema.safeParse(parseJson(raw))
    if (!parsed.success) return { ok: false, error: '梦境结构无效或无法通关。' }
    return { ok: true, dream: parsed.data }
  } catch (error) {
    return { ok: false, error: error instanceof RangeError ? '梦境过大。' : '链接内容已损坏。' }
  }
}

export async function copyShareLink(url: string) {
  try {
    await navigator.clipboard.writeText(url)
    return true
  } catch {
    return false
  }
}
