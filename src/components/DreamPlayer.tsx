import { coverUrl } from '../lib/assets'
import { RotateCcw } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { officialDreamById } from '../data/dreams'
import {
  applyChoice,
  createInitialRun,
  getCurrentEnding,
  getCurrentNode,
  getEndingProgressLabel,
} from '../lib/game'
import { decodeSharedDream } from '../lib/share'
import { readDreams } from '../lib/storage'
import { navigate } from '../lib/router'
import type { Choice, DreamEnding, DreamLevel, PlayerRun } from '../types'

export function PlayPage({ dreamId }: { dreamId: string }) {
  const dream =
    officialDreamById.get(dreamId) ?? readDreams().items.find((item) => item.id === dreamId)?.dream

  if (!dream) {
    return (
      <main tabIndex={-1} className="page">
        <section className="empty-state">
          <h1>没有找到这个梦境</h1>
          <p>它可能已经从本机删除，或链接不完整。</p>
          <button className="primary" type="button" onClick={() => navigate('/')}>
            回到首页
          </button>
        </section>
      </main>
    )
  }

  return <DreamPlayer dream={dream} />
}

export function SharedPlayPage({ encoded }: { encoded: string }) {
  const result = useMemo(() => decodeSharedDream(encoded), [encoded])

  if (!result.ok) {
    return (
      <main tabIndex={-1} className="page">
        <section className="empty-state">
          <h1>分享链接无效</h1>
          <p>{result.error}</p>
          <button className="primary" type="button" onClick={() => navigate('/')}>
            回到首页
          </button>
        </section>
      </main>
    )
  }

  return <DreamPlayer key={encoded} dream={result.dream} shared />
}

export function DreamPlayer({ dream, shared = false }: { dream: DreamLevel; shared?: boolean }) {
  return <Session key={dream.id} dream={dream} shared={shared} />
}

function Session({ dream, shared }: { dream: DreamLevel; shared: boolean }) {
  const [run, setRun] = useState<PlayerRun>(() => createInitialRun(dream))
  const node = getCurrentNode(dream, run)
  const ending = getCurrentEnding(dream, run)

  const stage = useRef<HTMLElement>(null)
  const previous = useRef(run)
  useEffect(() => {
    if (previous.current === run) return
    previous.current = run
    const heading = stage.current?.querySelector('h2')
    heading?.focus({ preventScroll: true })
    stage.current?.scrollIntoView({ block: 'start' })
  }, [run])

  function choose(choice: Choice) {
    setRun((current) => applyChoice(dream, current, choice.id))
  }

  return (
    <main tabIndex={-1} className="play-layout">
      <aside className="player-side">
        <img src={coverUrl(dream.cover)} alt={`${dream.figureName}梦境封面`} />
        <span className="pill">
          {shared ? '分享梦境' : dream.source === 'official' ? '官方梦境' : '本机梦境'}
        </span>
        <h1>{dream.title}</h1>
        <p>{dream.summary}</p>
        <StatsPanel run={run} />
        <button className="secondary" type="button" onClick={() => setRun(createInitialRun(dream))}>
          <RotateCcw aria-hidden="true" size={16} />
          重新入梦
        </button>
      </aside>
      <section className="event-stage" ref={stage}>
        {ending ? (
          <EndingPanel ending={ending} run={run} />
        ) : node ? (
          <>
            <div className="progress-line">
              <span>{dream.figureName}</span>
              <span>{getEndingProgressLabel(dream, run)}</span>
            </div>
            {run.history.at(-1)?.result && (
              <aside className="echo-panel" aria-live="polite">
                <strong>上一念回响</strong>
                <p>{run.history.at(-1)?.result}</p>
              </aside>
            )}
            <article className="event-card">
              <p className="eyebrow">梦境节点</p>
              <h2 tabIndex={-1}>{node.title}</h2>
              <p>{node.body}</p>
            </article>
            <div className="choice-grid">
              {node.choices.map((choice) => (
                <button
                  key={choice.id}
                  className="choice-card"
                  type="button"
                  onClick={() => choose(choice)}
                >
                  <span>{choice.label}</span>
                  <small>{choice.preview}</small>
                </button>
              ))}
            </div>
          </>
        ) : (
          <div className="empty-state">
            <h2>梦境节点缺失</h2>
            <button className="primary" type="button" onClick={() => setRun(createInitialRun(dream))}>
              重置梦境
            </button>
          </div>
        )}
      </section>
    </main>
  )
}

function StatsPanel({ run }: { run: PlayerRun }) {
  const entries = [
    ['智慧', run.stats.wisdom],
    ['胆识', run.stats.courage],
    ['心性', run.stats.sanity],
    ['声望', run.stats.reputation],
    ['天命偏差', run.stats.fate],
  ] as const

  return (
    <div className="stats-panel">
      {entries.map(([label, value]) => (
        <div key={label}>
          <span>{label}</span>
          <strong>{value}</strong>
          <meter aria-label={label} min="0" max="100" value={value} />
        </div>
      ))}
    </div>
  )
}

function EndingPanel({ ending, run }: { ending: DreamEnding; run: PlayerRun }) {
  return (
    <article className="ending-panel">
      <p className="eyebrow">梦醒时分</p>
      <h2 tabIndex={-1}>{ending.title}</h2>
      <p>{ending.body}</p>
      <StatsPanel run={run} />
      <div className="history-list">
        {run.history.map((item, index) => (
          <span key={`${index}-${item.nodeId}-${item.choiceId}`}>
            {index + 1}. {item.choiceLabel}：{item.result}
          </span>
        ))}
      </div>
      <div className="action-row">
        <button className="primary" type="button" onClick={() => navigate('/')}>
          回到首页
        </button>
        <button className="secondary" type="button" onClick={() => navigate('/create')}>
          制作自己的梦
        </button>
      </div>
    </article>
  )
}
