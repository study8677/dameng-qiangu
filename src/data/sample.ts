import { officialDreams } from './dreams'
import type { Creation } from '../lib/creation'
import type { DreamLevel } from '../types'

export function buildSample({ figure, theme }: Creation): DreamLevel {
  const id = `local-${crypto.randomUUID()}`
  const title = `${figure.name} · ${theme}`.slice(0, 50).replace(/[\uD800-\uDBFF]$/, '')
  const base = officialDreams.find((dream) => dream.figureId === figure.id)
  if (base)
    return {
      ...base,
      id,
      title,
      source: 'local',
      summary: `基于《${base.title}》生成的本地样例，可先试玩和分享。`,
    }
  return {
    schemaVersion: 'dream-level-v1',
    id,
    source: 'local',
    title,
    summary: `围绕${figure.name}的自定义模板梦境，可先试玩、保存和分享。`,
    figureId: figure.id,
    figureName: figure.name,
    era: figure.era,
    cover: figure.cover,
    tags: figure.tags,
    initialStats: {
      wisdom: 58,
      courage: 54,
      sanity: 52,
      reputation: 48,
      fate: 24,
    },
    startNodeId: 'n1',
    nodes: [
      {
        id: 'n1',
        title: '梦门初启',
        body: `${figure.era}的夜色压在案前。你成为${figure.name}，眼前的梦境只剩一个问题：${theme}？`,
        choices: [
          customChoice('c1', '直面危局', '把自己推到风暴正中', 'n2', {
            courage: 7,
            reputation: 3,
            fate: 5,
          }),
          customChoice('c2', '先问人心', '从众人的恐惧里寻找答案', 'n3', {
            wisdom: 5,
            sanity: 4,
          }),
          customChoice('c3', '暂避锋芒', '退到暗处等待时机', 'e2', {
            sanity: 3,
            courage: -7,
          }),
        ],
      },
      {
        id: 'n2',
        title: '风雷入局',
        body: '局势骤然逼近，旧友、敌手与百姓都把目光投向你。每一个选择都会写进梦里的史册。',
        choices: [
          customChoice('c1', '孤注一掷', '以胆识撕开困局', 'e1', {
            courage: 8,
            fate: 8,
          }),
          customChoice('c2', '借势而行', '让盟友承担一部分命运', 'n3', {
            wisdom: 5,
            reputation: 4,
          }),
          customChoice('c3', '急求虚名', '用声望掩盖真实危机', 'e3', {
            reputation: 4,
            sanity: -10,
          }),
        ],
      },
      {
        id: 'n3',
        title: '史册将明',
        body: '梦境的最后一页尚未落墨。你看见不同结局在灯影里重叠，等待你亲手选定。',
        choices: [
          customChoice('c1', '守住本心', '把选择交还给良知', 'e4', {
            sanity: 8,
            wisdom: 3,
          }),
          customChoice('c2', '承担代价', '让个人命运为大局让路', 'e1', {
            courage: 6,
            reputation: 5,
          }),
          customChoice('c3', '随波逐势', '用轻松换走沉重责任', 'e3', {
            fate: 7,
            reputation: -8,
          }),
        ],
      },
    ],
    endings: [
      {
        id: 'e1',
        title: '一念开山',
        body: `${figure.name}承担了最沉重的代价，也把梦境推向更开阔的后世。史官写下你的名字时，墨色仍带着风雷。`,
        tone: 'bright',
      },
      {
        id: 'e2',
        title: '暗处余声',
        body: '你避开了最锋利的命运，也错过了最能改变局势的一刻。梦醒后，仍有回声在暗处徘徊。',
        tone: 'quiet',
      },
      {
        id: 'e3',
        title: '浮名成锁',
        body: '声名短暂照亮了你，却也锁住了你。史册没有遗忘，只是写得格外冷。',
        tone: 'warning',
      },
      {
        id: 'e4',
        title: '本心如灯',
        body: '你没有赢下所有局势，却守住了最难被夺走的东西。梦境暗下去时，本心仍亮着。',
        tone: 'bright',
      },
    ],
  }
}

function customChoice(
  id: string,
  label: string,
  intent: string,
  targetId: string,
  effects: DreamLevel['nodes'][number]['choices'][number]['effects'],
) {
  const names: Record<string, string> = {
    wisdom: '智慧',
    courage: '胆识',
    sanity: '心性',
    reputation: '声望',
    fate: '天命偏差',
  }
  const statEcho = Object.entries(effects)
    .filter(([, value]) => typeof value === 'number' && value !== 0)
    .map(([key, value]) => `${names[key] ?? key}${value > 0 ? '+' : ''}${value}`)
    .join(' / ')
  return {
    id,
    label,
    intent,
    targetId,
    effects,
    preview: intent,
    result: `你选择“${label}”，${intent}。梦境随之改写，${statEcho || '命运偏向了新的方向'}。`,
  }
}
