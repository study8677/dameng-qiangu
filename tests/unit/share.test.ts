import { expect, it, vi } from 'vitest'
import LZString from 'lz-string'
import { copyShareLink, decodeSharedDream, encodeSharedDream } from '../../src/lib/share'
import { coverUrl } from '../../src/lib/assets'
import { officialDreams } from '../../src/data/dreams'
import { dream } from './fixtures'

const compress = LZString.compressToEncodedURIComponent
it('decodes legacy URI links including Unicode, repeated phrases and all official dreams', () => {
  for (const level of officialDreams) {
    const data = { ...level, title: '🌙' + level.title + 'a'.repeat(32) }
    expect(decodeSharedDream(compress(JSON.stringify(data)))).toEqual({ ok: true, dream: data })
  }
})
it.each([
  'javascript:x',
  'https://host/covers/x.svg',
  'covers/../x.svg',
  'covers/libai.svg?x',
  'covers/other.svg',
])('rejects non-catalog cover %s', (cover) => {
  expect(decodeSharedDream(encodeSharedDream({ ...dream, cover })).ok).toBe(false)
  expect(coverUrl(cover)).toContain('covers/zhugeliang.svg')
})
it.each(['__proto__', 'constructor', 'prototype'])('rejects reserved key %s', (key) => {
  const raw = JSON.stringify({ ...dream, [key]: {} })
  expect(decodeSharedDream(compress(raw))).toMatchObject({ ok: false, error: '链接内容已损坏。' })
})
it('limits encoding, expansion, UTF-8 bytes and nesting independently', () => {
  expect(decodeSharedDream('a'.repeat(24_001))).toMatchObject({ error: '分享链接过长。' })
  for (const raw of ['a'.repeat(500_000), '云'.repeat(22_000)]) {
    const encoded = compress(raw)
    expect(encoded.length).toBeLessThan(24000)
    expect(decodeSharedDream(encoded)).toEqual({ ok: false, error: '梦境过大。' })
  }
  expect(decodeSharedDream(compress('['.repeat(20) + ']'.repeat(20)))).toMatchObject({
    error: '链接内容已损坏。',
  })
  expect(() => encodeSharedDream({ ...dream, summary: '大'.repeat(23000) })).toThrow(RangeError)
  const long = Array.from({ length: 14500 }, (_, i) => String.fromCharCode(5000 + i)).join('')
  expect(() => encodeSharedDream({ ...dream, summary: long })).toThrow('分享链接过长')
})
it.each([
  '',
  '!',
  encodeSharedDream(dream) + 'AA',
  'P',
  'abc',
  'z',
  compress('{'),
  compress('{}'),
  encodeSharedDream({ ...dream, startNodeId: 'absent' }),
])('returns structured failures #%#', (value) => {
  expect(decodeSharedDream(value)).toMatchObject({ ok: false })
})
it('reports clipboard failure without injecting DOM nodes', async () => {
  const writeText = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error())
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  expect(await copyShareLink('url')).toBe(true)
  expect(writeText).toHaveBeenCalledWith('url')
  expect(await copyShareLink('url')).toBe(false)
  vi.stubGlobal('navigator', {})
  expect(await copyShareLink('url')).toBe(false)
  expect(document.querySelector('textarea')).toBeNull()
})
