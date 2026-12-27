import { at, dream } from './fixtures'
import type { DreamLevel, PlayerRun } from '../../src/types'
import { figures } from '../../src/data/figures'
import { applyEffects, getCurrentNode, getEndingProgressLabel } from '../../src/lib/game'
import { describe, expect, it } from 'vitest'
import { officialDreams } from '../../src/data/dreams'
import { applyChoice, createInitialRun, getCurrentEnding, validateDreamGraph } from '../../src/lib/game'
import { decodeSharedDream, encodeSharedDream } from '../../src/lib/share'
import { dreamLevelSchema } from '../../src/lib/schemas'

describe('DreamLevel schema', () => {
  it('accepts every official dream', () => {
    for (const dream of officialDreams) {
      expect(dreamLevelSchema.safeParse(dream).success).toBe(true)
      expect(validateDreamGraph(dream).ok).toBe(true)
    }
  })

  it('rejects malformed dreams', () => {
    const malformed = { ...officialDreams[0], nodes: [] }
    expect(dreamLevelSchema.safeParse(malformed).success).toBe(false)
  })

  it('accepts a playable custom historical figure dream', () => {
    const customDream = {
      ...officialDreams[0],
      id: 'local-custom-su-shi',
      source: 'local',
      figureId: 'custom-su-shi',
      figureName: '苏轼',
      era: '北宋',
      tags: ['自定义', '词人'],
      cover: 'covers/zhugeliang.svg',
    }

    const parsed = dreamLevelSchema.safeParse(customDream)
    expect(parsed.success).toBe(true)
    if (!parsed.success) return
    expect(validateDreamGraph(parsed.data).ok).toBe(true)

    const decoded = decodeSharedDream(encodeSharedDream(parsed.data))
    expect(decoded.ok).toBe(true)
    if (decoded.ok) expect(decoded.dream.figureName).toBe('苏轼')
  })
})

describe('game engine', () => {
  it('applies choice effects and advances nodes', () => {
    const dream = officialDreams.find((item) => item.id === 'official-zhugeliang')
    if (!dream) throw new Error('Missing dream')
    const run = createInitialRun(dream)
    const next = applyChoice(dream, run, 'c1')
    expect(next.currentNodeId).toBe('n2')
    expect(next.stats.courage).toBeGreaterThan(run.stats.courage)
    expect(next.history).toHaveLength(1)
    expect(next.history[0]?.result).toContain('草庐门开')
  })

  it('reaches an ending', () => {
    const dream = officialDreams.find((item) => item.id === 'official-zhugeliang')
    if (!dream) throw new Error('Missing dream')
    let run = createInitialRun(dream)
    for (const choiceId of ['c1', 'c1', 'c1', 'c1', 'c1', 'c3']) {
      run = applyChoice(dream, run, choiceId)
    }
    expect(getCurrentEnding(dream, run)?.id).toBe('e4')
  })
})

describe('share links', () => {
  it('round-trips a dream through URL-safe compression', () => {
    const dream = officialDreams[0]
    if (!dream) throw new Error('Missing dream')
    const encoded = encodeSharedDream(dream)
    const decoded = decodeSharedDream(encoded)
    expect(decoded.ok).toBe(true)
    if (decoded.ok) expect(decoded.dream.title).toBe(dream.title)
  })

  it('rejects damaged share payloads', () => {
    expect(decodeSharedDream('not-a-real-dream').ok).toBe(false)
  })
})

describe('graph invariants', () => {
  it.each([
    [
      'absent start',
      (d: DreamLevel) => {
        d.startNodeId = 'missing'
      },
    ],
    [
      'ending start',
      (d: DreamLevel) => {
        d.startNodeId = 'e1'
      },
    ],
    [
      'duplicate node',
      (d: DreamLevel) => {
        at(d.nodes).id = 'n2'
      },
    ],
    [
      'duplicate ending',
      (d: DreamLevel) => {
        at(d.endings).id = 'e2'
      },
    ],
    [
      'shared ID',
      (d: DreamLevel) => {
        at(d.endings).id = 'n1'
      },
    ],
    [
      'duplicate choice',
      (d: DreamLevel) => {
        at(at(d.nodes).choices).id = 'c2'
      },
    ],
    [
      'duplicate label',
      (d: DreamLevel) => {
        at(at(d.nodes).choices).label = '赴市问民'
      },
    ],
    [
      'empty choices',
      (d: DreamLevel) => {
        at(d.nodes).choices = []
      },
    ],
    [
      'missing target',
      (d: DreamLevel) => {
        at(at(d.nodes).choices).targetId = 'invalid'
      },
    ],
    [
      'self loop',
      (d: DreamLevel) => {
        at(at(d.nodes).choices).targetId = 'n1'
      },
    ],
    [
      'trap',
      (d: DreamLevel) => {
        for (const c of at(d.nodes, 1).choices) c.targetId = 'n5'
        for (const c of at(d.nodes, 4).choices) c.targetId = 'n2'
      },
    ],
    [
      'too few endings',
      (d: DreamLevel) => {
        d.endings.length = 2
      },
    ],
    [
      'unreachable ending',
      (d: DreamLevel) => {
        d.endings.push({ ...at(d.endings), id: 'e5' })
      },
    ],
    [
      'unreachable node',
      (d: DreamLevel) => {
        d.nodes.push({ ...at(d.nodes), id: 'n7' })
      },
    ],
  ] as const)('rejects %s', (_, mutate) => {
    const clone = structuredClone(dream)
    mutate(clone)
    expect(validateDreamGraph(clone).ok).toBe(false)
  })

  it('checks the full official catalog, every choice and all endings', () => {
    expect(figures).toHaveLength(6)
    for (const figure of figures) {
      const level = officialDreams.find((item) => item.id === figure.officialDreamId)
      if (!level) throw new Error(figure.id)
      expect(level.figureId).toBe(figure.id)
      expect(level.cover).toBe(figure.cover)
      expect(level.nodes).toHaveLength(6)
      const endings = new Set<string>()
      function visit(run: PlayerRun) {
        if (!level) throw new Error('Missing dream')
        if (run.endingId) {
          endings.add(run.endingId)
          expect(getCurrentNode(level, run)).toBeNull()
          expect(applyChoice(level, run, 'c1')).toBe(run)
          return
        }
        const node = getCurrentNode(level, run)
        if (!node) throw new Error('Missing node')
        for (const choice of node.choices) {
          const next = applyChoice(level, run, choice.id)
          expect(next.history.at(-1)?.result).toEqual(choice.result)
          visit(next)
        }
      }
      visit(createInitialRun(level))
      expect(endings.size).toBe(4)
    }
  })

  it('does not advance on foreign runs, broken targets or unknown choices', () => {
    const run = createInitialRun(dream)
    const broken = structuredClone(dream)
    at(at(broken.nodes).choices).targetId = 'missing'
    expect(applyChoice(broken, run, 'c1')).toBe(run)
    expect(applyChoice(dream, run, 'unknown')).toBe(run)
    expect(applyChoice({ ...dream, id: 'other' }, run, 'c1')).toBe(run)
    expect(getCurrentEnding(dream, run)).toBeNull()
    expect(run.history).toEqual([])
    at(broken.nodes).choices.pop()
    expect(getEndingProgressLabel(broken, run)).toContain('2 种抉择')
    expect(getEndingProgressLabel(broken, { ...run, endingId: 'e1' })).toContain('0 种抉择')
  })

  it('bounds non-finite stats and ignores invalid effects', () => {
    const stats = { wisdom: 105, courage: -2, sanity: NaN, reputation: Infinity, fate: 25 }
    expect(createInitialRun({ ...dream, initialStats: stats }).stats).toEqual({
      wisdom: 100,
      courage: 0,
      sanity: 0,
      reputation: 0,
      fate: 25,
    })
    expect(
      applyEffects(stats, {
        ...at(at(dream.nodes).choices),
        effects: {
          wisdom: 6,
          courage: -20,
          fate: NaN,
          sanity: Infinity,
        },
      }),
    ).toMatchObject({ wisdom: 100, courage: 0, fate: 25, sanity: 0 })
  })
})
