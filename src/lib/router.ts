import { figures } from '../data/figures'

export function navigate(hash: string) {
  window.location.hash = hash
}

export function parseRoute(hash: string) {
  if (hash.startsWith('#dream=')) return { name: 'shared', encoded: hash.slice(7) } as const
  const [path, query] = hash.slice(1).split('?')
  if (path === '/create') {
    const id = new URLSearchParams(query).get('figure')
    return { name: 'create', figure: figures.find((f) => f.id === id)?.id ?? 'zhugeliang' } as const
  }
  if (path === '/mine') return { name: 'mine' } as const
  if (path?.startsWith('/play/')) return { name: 'play', dreamId: path.slice(6) } as const
  return { name: 'home' } as const
}
