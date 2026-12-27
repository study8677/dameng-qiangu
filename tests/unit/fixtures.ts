import { officialDreams } from '../../src/data/dreams'
import type { Creation } from '../../src/lib/creation'

export function at<T>(items: T[], index = 0): T {
  const value = items[index]
  if (value === undefined) throw new Error('Missing test fixture')
  return value
}

export const dream = at(officialDreams)
export const input: Creation = {
  figure: {
    id: 'custom-su-shi',
    name: '苏轼',
    era: '北宋',
    tags: ['词人', '文臣'],
    summary: '在贬谪中寻找旷达。',
    cover: 'covers/zhugeliang.svg',
  },
  theme: '赤壁',
  notes: '',
  style: '诗意',
  length: '短篇',
}

export const narrative = {
  title: dream.title,
  summary: dream.summary,
  tags: dream.tags,
  initialStats: dream.initialStats,
  startNodeId: dream.startNodeId,
  endings: dream.endings,
  nodes: dream.nodes.map((node) => ({
    ...node,
    choices: node.choices.map((choice) => ({
      ...choice,
      effects: { wisdom: 0, courage: 0, sanity: 0, reputation: 0, fate: 0, ...choice.effects },
    })),
  })),
}

export function hangingFetch(_url: string, options: RequestInit) {
  return new Promise<Response>((_, reject) => {
    options.signal?.addEventListener('abort', () => reject(new Error('aborted')))
  })
}
