const reserved = new Set(['__proto__', 'constructor', 'prototype'])

export function isSafeTree(value: unknown, depth = 0): boolean {
  if (depth > 16) return false
  if (!value || typeof value !== 'object') return true
  return Object.entries(value).every(
    ([key, child]) => !reserved.has(key) && isSafeTree(child, depth + 1),
  )
}

export function parseJson(text: string): unknown {
  const value: unknown = JSON.parse(text)
  if (!isSafeTree(value)) throw new Error('Invalid JSON tree')
  return value
}
