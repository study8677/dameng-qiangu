import { z } from 'zod'
import { savedDreamSchema } from './schemas'
import type { DreamLevel } from '../types'
import { isSafeTree } from './json'

export const storageKey = 'dameng-qiangu:saved-dreams:v1'
const backupKey = storageKey + ':corrupted-backup'
const envelope = z.strictObject({ version: z.literal(2), items: z.array(z.unknown()) })

export type SavedDream = z.infer<typeof savedDreamSchema>
type Snapshot = {
  items: SavedDream[]
  skipped: number
  error?: string
  corrupt?: string
}
const unavailable = '无法访问本机存储，请检查隐私设置。'

export function readDreams(): Snapshot {
  let raw: string | null
  try {
    raw = window.localStorage.getItem(storageKey)
  } catch {
    return { items: [], skipped: 0, error: unavailable }
  }
  if (raw === null) return { items: [], skipped: 0 }
  try {
    const value: unknown = JSON.parse(raw)
    // Legacy saves were plain arrays under the same key. Migrate on next write.
    const parsed = envelope.safeParse(Array.isArray(value) ? { version: 2, items: value } : value)
    if (!parsed.success) return { items: [], skipped: 0, error: '存档格式未知，已保留原始数据。' }
    const items = new Map<string, SavedDream>()
    for (const record of parsed.data.items) {
      if (!isSafeTree(record)) continue
      const result = savedDreamSchema.safeParse(record)
      if (result.success && !items.has(result.data.id)) items.set(result.data.id, result.data)
    }
    return { items: [...items.values()], skipped: parsed.data.items.length - items.size }
  } catch {
    return { items: [], skipped: 0, error: '存档损坏，写入前将尝试备份。', corrupt: raw }
  }
}

type Result<T> = { ok: true; value: T } | { ok: false; error: string }

function update<T>(change: (items: SavedDream[]) => SavedDream[], value: T): Result<T> {
  const snapshot = readDreams()
  try {
    if (snapshot.corrupt !== undefined) {
      const backup = localStorage.getItem(backupKey)
      if (backup !== null && backup !== snapshot.corrupt)
        return { ok: false, error: '已有其他损坏存档的备份，未覆盖数据。' }
      if (backup === null) localStorage.setItem(backupKey, snapshot.corrupt)
    } else if (snapshot.error) return { ok: false, error: snapshot.error }
    const items = change(snapshot.items)
    localStorage.setItem(storageKey, JSON.stringify({ version: 2, items }))
    return { ok: true, value }
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof DOMException && error.name === 'QuotaExceededError'
          ? '本机存储空间不足，请清理后重试。'
          : unavailable,
    }
  }
}

export function saveGeneratedDream(dream: DreamLevel): Result<SavedDream> {
  const result = savedDreamSchema.safeParse({ id: dream.id, createdAt: new Date().toISOString(), dream })
  if (!result.success) return { ok: false, error: '梦境结构无效，无法保存。' }
  return update(
    (items) => [result.data, ...items.filter((item) => item.id !== dream.id)].slice(0, 30),
    result.data,
  )
}

export function deleteSavedDream(id: string) {
  return update((items) => items.filter((item) => item.id !== id), id)
}

export function subscribeDreams(listener: (snapshot: Snapshot) => void) {
  function refresh(event: StorageEvent) {
    if (event.key === storageKey || event.key === null) listener(readDreams())
  }
  window.addEventListener('storage', refresh)
  return () => window.removeEventListener('storage', refresh)
}
