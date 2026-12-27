import { coverUrl } from '../lib/assets'
import { BookOpen, Loader2, Sparkles } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { figures } from '../data/figures'
import { buildSample } from '../data/sample'
import { generateDream, GenerationError } from '../lib/aiClient'
import { creationSchema, defaultCover, lengths, styles } from '../lib/creation'
import { navigate } from '../lib/router'
import { saveGeneratedDream } from '../lib/storage'

type Status =
  | { state: 'idle' | 'loading' }
  | { state: 'error'; message: string; field?: string }
  | { state: 'success'; id: string }

const hints: Record<string, string> = {
  name: '请填写人物姓名，最多 24 字。',
  era: '请填写所处时代，最多 20 字。',
  tags: '请填写 1 至 6 个标签，每个最多 12 字。',
  summary: '人物简介最多 160 字。',
  theme: '请填写梦境主题，最多 40 字。',
  notes: '补充设定最多 300 字。',
}

export function DreamCreator({ initialFigure }: { initialFigure: string }) {
  const [custom, setCustom] = useState(false)
  const [figureId, setFigureId] = useState(initialFigure)
  const [name, setName] = useState('苏轼')
  const [era, setEra] = useState('北宋')
  const [tags, setTags] = useState('词人,文臣')
  const [summary, setSummary] = useState('在贬谪、才名与家国之间寻找旷达之道。')
  const [theme, setTheme] = useState('功业未竟')
  const [style, setStyle] = useState<string>(styles[0])
  const [length, setLength] = useState<string>(lengths[0])
  const [notes, setNotes] = useState('')
  const [status, setStatus] = useState<Status>({ state: 'idle' })
  const active = useRef<AbortController | null>(null)
  const token = useRef<HTMLInputElement>(null)
  const loading = status.state === 'loading'
  const official = figures.find((item) => item.id === figureId)
  const figure =
    custom || !official
      ? {
          name,
          era,
          tags: tags.split(/[,，、\s]+/).filter(Boolean),
          summary,
          cover: defaultCover,
        }
      : official

  useEffect(() => () => active.current?.abort(), [])

  function cancel() {
    active.current?.abort()
    active.current = null
    setStatus({ state: 'idle' })
  }

  async function submit(local: boolean) {
    if (active.current) return
    const controller = new AbortController()
    active.current = controller
    try {
      const { name, era, tags, summary, cover } = figure
      const id = custom ? `custom-${crypto.randomUUID()}` : figureId
      const result = creationSchema.safeParse({
        figure: { id, name, era, tags, summary, cover },
        theme,
        style,
        length,
        notes,
      })
      if (!result.success) {
        const issue = result.error.issues[0]
        const path = issue?.path
        const field = String(path?.[0] === 'figure' ? path[1] : path?.[0])
        const message = issue?.code === 'custom' ? issue.message : (hints[field] ?? '请检查创作设定。')
        setStatus({ state: 'error', message, field })
        document.getElementById(field)?.focus()
        return
      }
      if (!local) setStatus({ state: 'loading' })
      const dream = local
        ? buildSample(result.data)
        : await generateDream(result.data, {
            signal: controller.signal,
            token: token.current?.value,
          })
      if (controller.signal.aborted) return
      const saved = saveGeneratedDream(dream)
      setStatus(
        saved.ok ? { state: 'success', id: saved.value.id } : { state: 'error', message: saved.error },
      )
    } catch (error) {
      if (!controller.signal.aborted)
        setStatus({
          state: 'error',
          message:
            error instanceof GenerationError ? error.message : '制作失败，请检查输入和浏览器设置。',
        })
    } finally {
      if (active.current === controller) active.current = null
    }
  }

  function field(id: string, maxLength: number) {
    const invalid = status.state === 'error' && status.field === id
    return { id, maxLength, 'aria-invalid': invalid, 'aria-describedby': invalid ? 'error' : undefined }
  }

  return (
    <main tabIndex={-1} className="page two-column">
      <form
        className="panel create-panel"
        onSubmit={(event) => {
          event.preventDefault()
          void submit(false)
        }}
      >
        <p className="eyebrow">AI 创作自己的历史人物梦境</p>
        <h1>选择人物，写下你想让大家游玩的梦。</h1>
        <fieldset disabled={loading} onChange={() => setStatus({ state: 'idle' })}>
          <div className="mode-tabs" role="group" aria-label="人物来源">
            {[false, true].map((mode) => (
              <button
                type="button"
                key={String(mode)}
                aria-pressed={custom === mode}
                className={custom === mode ? 'active' : ''}
                onClick={() => {
                  setCustom(mode)
                  setStatus({ state: 'idle' })
                }}
              >
                {mode ? '自定义人物' : '官方人物'}
              </button>
            ))}
          </div>
          {custom ? (
            <div className="custom-figure-grid">
              <label>
                人物姓名
                <input {...field('name', 24)} value={name} onChange={(e) => setName(e.target.value)} />
              </label>
              <label>
                所处时代
                <input {...field('era', 20)} value={era} onChange={(e) => setEra(e.target.value)} />
              </label>
              <label>
                人物标签
                <input {...field('tags', 80)} value={tags} onChange={(e) => setTags(e.target.value)} />
              </label>
              <label>
                人物简介
                <textarea
                  {...field('summary', 160)}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                />
              </label>
            </div>
          ) : (
            <label>
              历史人物
              <select value={figureId} onChange={(e) => setFigureId(e.target.value)}>
                {figures.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} · {item.era}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            梦境主题
            <input {...field('theme', 40)} value={theme} onChange={(e) => setTheme(e.target.value)} />
          </label>
          <div className="form-grid">
            <label>
              风格
              <select value={style} onChange={(e) => setStyle(e.target.value)}>
                {styles.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>
            <label>
              长度
              <select value={length} onChange={(e) => setLength(e.target.value)}>
                {lengths.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>
          </div>
          <label>
            补充设定
            <textarea
              {...field('notes', 300)}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="例如：希望从风波亭前夜开始，让玩家在忠义与改命之间选择。"
            />
          </label>
          <details>
            <summary>代理访问令牌（可选）</summary>
            <label>
              访问令牌
              <input type="password" ref={token} maxLength={256} autoComplete="off" />
            </label>
            <p>仅供私有代理使用。请勿输入 OpenAI 密钥。</p>
          </details>
          <div className="action-row">
            <button className="primary" type="submit">
              {loading ? (
                <Loader2 aria-hidden="true" className="spin" size={18} />
              ) : (
                <Sparkles aria-hidden="true" size={18} />
              )}
              生成梦境
            </button>
            <button
              className="secondary"
              type="button"
              onClick={() => {
                void submit(true)
              }}
            >
              <BookOpen aria-hidden="true" size={18} />
              保存本地样例
            </button>
          </div>
        </fieldset>
        {loading && (
          <button className="secondary" type="button" onClick={cancel}>
            取消生成
          </button>
        )}
        {status.state === 'error' && (
          <p role="alert" id="error" className="notice error">
            {status.message}
          </p>
        )}
        {status.state === 'success' && (
          <div className="notice success" role="status">
            <strong>已保存为本机私密梦境。</strong>
            <div className="action-row compact">
              <button type="button" onClick={() => navigate(`/play/${status.id}`)}>
                立即试玩
              </button>
              <button type="button" onClick={() => navigate('/mine')}>
                去复制分享链接
              </button>
            </div>
          </div>
        )}
      </form>
      <aside className="panel preview-panel">
        <img src={coverUrl(figure.cover)} alt={`${figure.name}封面`} />
        <h2>{figure.name}</h2>
        <p>{figure.summary}</p>
        <ul>
          <li>请选择清朝以前的历史人物。标签用逗号分隔，每个最多 12 字，最多 6 个。</li>
          <li>AI 生成会将设定发送至代理和 OpenAI，请勿填写隐私信息。</li>
          <li>本地样例沿用官方剧情或三节点模板，无需联网生成。</li>
          <li>本机最多保留最近 30 条梦境，分享链接包含完整剧情。</li>
        </ul>
      </aside>
    </main>
  )
}
