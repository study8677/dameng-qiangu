import { beforeEach, expect, it, vi } from 'vitest'
import {
  deleteSavedDream,
  readDreams,
  saveGeneratedDream,
  storageKey,
  subscribeDreams,
} from '../../src/lib/storage'
import { dream } from './fixtures'

const record = { id: dream.id, dream, createdAt: new Date().toISOString() }
beforeEach(() => localStorage.clear())

it('migrates arrays and isolates corrupt records without losing good neighbors', () => {
  const other = { ...record, id: 'other', dream: { ...dream, id: 'other' } }
  localStorage.setItem(
    storageKey,
    JSON.stringify([
      record,
      null,
      {},
      { constructor: {} },
      record,
      { ...record, id: 'bad' },
      { ...record, dream: { ...dream, startNodeId: 'e1' } },
      other,
    ]),
  )
  expect(readDreams()).toEqual({ items: [record, other], skipped: 6 })
  expect(saveGeneratedDream({ ...dream, id: 'fresh' }).ok).toBe(true)
  expect(localStorage.getItem(storageKey)).toContain('"version":2')
  expect(readDreams().items.slice(1)).toEqual([record, other])
  expect(deleteSavedDream('fresh').ok).toBe(true)
  expect(readDreams().items).toEqual([record, other])
})
it('deduplicates by ID, rejects bad graphs and evicts oldest after 30', () => {
  for (let i = 0; i <= 30; i++) expect(saveGeneratedDream({ ...dream, id: String(i) }).ok).toBe(true)
  expect(saveGeneratedDream({ ...dream, id: '1', title: '修改' }).ok).toBe(true)
  expect(saveGeneratedDream({ ...dream, startNodeId: 'no' }).ok).toBe(false)
  const { items } = readDreams()
  expect(items).toHaveLength(30)
  expect(items[0]).toMatchObject({ id: '1', dream: { title: '修改' } })
  expect(items.some((item) => item.id === '0')).toBe(false)
})
it('backs up malformed JSON exactly once and refuses to overwrite another corrupt save', () => {
  localStorage.setItem(storageKey, '{bad')
  expect(readDreams().error).toContain('损坏')
  expect(saveGeneratedDream(dream).ok).toBe(true)
  expect(localStorage.getItem(storageKey + ':corrupted-backup')).toBe('{bad')
  localStorage.setItem(storageKey, '{bad')
  expect(saveGeneratedDream(dream).ok).toBe(true)
  localStorage.setItem(storageKey, 'another')
  expect(saveGeneratedDream(dream).ok).toBe(false)
  expect(localStorage.getItem(storageKey)).toBe('another')
})
it('preserves unknown versions', () => {
  localStorage.setItem(storageKey, '{"version":3,"items":[]}')
  expect(deleteSavedDream('x').ok).toBe(false)
  expect(localStorage.getItem(storageKey)).toContain('"version":3')
})
it.each(['SecurityError', 'QuotaExceededError'])('reports %s on save and delete', (name) => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('', name)
  })
  expect(saveGeneratedDream(dream)).toMatchObject({ ok: false })
  expect(deleteSavedDream('x').ok).toBe(false)
})
it('tolerates denied reads', () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new DOMException()
  })
  expect(readDreams().error).toContain('隐私')
  expect(saveGeneratedDream(dream).ok).toBe(false)
})
it('re-reads storage on key changes and clears, then unsubscribes', () => {
  const listener = vi.fn()
  const stop = subscribeDreams(listener)
  window.dispatchEvent(new StorageEvent('storage', { key: 'unrelated' }))
  saveGeneratedDream(dream)
  window.dispatchEvent(new StorageEvent('storage', { key: storageKey, newValue: 'ignored' }))
  expect(listener).toHaveBeenCalledWith(
    expect.objectContaining({ items: [expect.objectContaining({ dream })] }),
  )
  localStorage.clear()
  window.dispatchEvent(new StorageEvent('storage'))
  stop()
  window.dispatchEvent(new StorageEvent('storage'))
  expect(listener).toHaveBeenCalledTimes(2)
})
