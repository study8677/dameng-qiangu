import type { Choice, DreamLevel, PlayerRun, StatBlock } from '../types.js'

const statKeys = ['wisdom', 'courage', 'sanity', 'reputation', 'fate'] as const

function clamp(value: number) {
  return Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 0
}

export function createInitialRun(dream: DreamLevel): PlayerRun {
  return {
    dreamId: dream.id,
    currentNodeId: dream.startNodeId,
    stats: updateStats(dream.initialStats, {}),
    history: [],
    endingId: null,
  }
}

export function getCurrentNode(dream: DreamLevel, run: PlayerRun) {
  if (run.dreamId !== dream.id || run.endingId) return null
  return dream.nodes.find((node) => node.id === run.currentNodeId) ?? null
}

export function getCurrentEnding(dream: DreamLevel, run: PlayerRun) {
  if (run.dreamId !== dream.id || !run.endingId) return null
  return dream.endings.find((ending) => ending.id === run.endingId) ?? null
}

export function applyChoice(dream: DreamLevel, run: PlayerRun, choiceId: string): PlayerRun {
  if (run.endingId) return run

  const node = getCurrentNode(dream, run)
  const choice = node?.choices.find((item) => item.id === choiceId)
  if (!node || !choice) return run

  const targetEnding = dream.endings.find((ending) => ending.id === choice.targetId)
  const targetNode = dream.nodes.find((nextNode) => nextNode.id === choice.targetId)

  if ((!targetNode && !targetEnding) || targetNode === node) return run

  return {
    ...run,
    currentNodeId: targetNode?.id ?? run.currentNodeId,
    stats: applyEffects(run.stats, choice),
    endingId: targetEnding?.id ?? null,
    history: [
      ...run.history,
      {
        nodeId: node.id,
        nodeTitle: node.title,
        choiceId: choice.id,
        choiceLabel: choice.label,
        result: choice.result,
      },
    ],
  }
}

export function applyEffects(stats: StatBlock, choice: Choice): StatBlock {
  return updateStats(stats, choice.effects)
}

function updateStats(stats: StatBlock, effects: Partial<StatBlock>): StatBlock {
  const next = { wisdom: 0, courage: 0, sanity: 0, reputation: 0, fate: 0 }
  for (const key of statKeys) {
    const delta = effects[key] ?? 0
    next[key] = clamp(clamp(stats[key]) + (Number.isFinite(delta) ? delta : 0))
  }
  return next
}

export function validateDreamGraph(dream: DreamLevel) {
  const nodes = new Map(dream.nodes.map((node) => [node.id, node]))
  const ids = new Set([...nodes.keys(), ...dream.endings.map((ending) => ending.id)])
  if (ids.size !== dream.nodes.length + dream.endings.length)
    return { ok: false, error: '节点与结局 ID 必须唯一。' }
  if (!nodes.has(dream.startNodeId)) return { ok: false, error: '起始节点不存在。' }
  if (dream.endings.length < 3) return { ok: false, error: '至少需要三个结局。' }

  for (const { choices } of dream.nodes) {
    if (
      !choices.length ||
      new Set(choices.map((c) => c.id)).size !== choices.length ||
      new Set(choices.map((c) => c.label.trim())).size !== choices.length
    )
      return { ok: false, error: '选项缺失或重复。' }
    if (choices.some((c) => !ids.has(c.targetId))) return { ok: false, error: '选项目标不存在。' }
  }

  // A finite DAG with an outgoing edge at every node can only terminate at an ending.
  const active = new Set<string>()
  const visited = new Set<string>()
  function visit(id: string): boolean {
    if (active.has(id)) return false
    if (visited.has(id)) return true
    active.add(id)
    for (const choice of nodes.get(id)?.choices ?? []) {
      if (!visit(choice.targetId)) return false
    }
    active.delete(id)
    visited.add(id)
    return true
  }
  if (!visit(dream.startNodeId)) return { ok: false, error: '梦境包含循环路径。' }
  if (visited.size !== ids.size) return { ok: false, error: '存在不可达节点或结局。' }
  return { ok: true, error: null }
}

export function getEndingProgressLabel(dream: DreamLevel, run: PlayerRun) {
  const count = getCurrentNode(dream, run)?.choices.length ?? 0
  return `第 ${run.history.length + 1} 念 · ${dream.endings.length} 个结局 · ${count} 种抉择`
}
