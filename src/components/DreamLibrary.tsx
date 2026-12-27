import { Copy, PenLine, Play, Sparkles, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { navigate } from '../lib/router'
import { copyShareLink, encodeSharedDream } from '../lib/share'
import { deleteSavedDream, readDreams, subscribeDreams, type SavedDream } from '../lib/storage'

export function DreamLibrary() {
  const [library, setLibrary] = useState(readDreams)
  const [error, setError] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => subscribeDreams(setLibrary), [])

  function remove(id: string) {
    const result = deleteSavedDream(id)
    setError(result.ok ? '' : result.error)
    if (result.ok) setLibrary(readDreams())
    heading.current?.focus()
  }

  return (
    <main tabIndex={-1} className="page">
      <section className="section-heading">
        <div>
          <p className="eyebrow">本机私密保存</p>
          <h1 tabIndex={-1} ref={heading}>
            我的梦境
          </h1>
        </div>
        <button className="primary" type="button" onClick={() => navigate('/create')}>
          <PenLine aria-hidden="true" size={17} />
          制作新梦
        </button>
      </section>
      {(error || library.error) && <p role="alert">{error || library.error}</p>}
      {library.skipped > 0 && <p role="status">已跳过 {library.skipped} 条无效或重复存档。</p>}
      {!library.items.length && !library.error && (
        <section className="empty-state">
          <Sparkles aria-hidden="true" size={36} />
          <h2>还没有自己的梦境</h2>
          <p>去选择一位历史人物，让 AI 帮你制作一个可以分享给别人游玩的梦。</p>
          <button className="primary" type="button" onClick={() => navigate('/create')}>
            开始制作
          </button>
        </section>
      )}
      <section className="dream-list">
        {library.items.map((item) => (
          <DreamRow key={item.id} item={item} remove={remove} />
        ))}
      </section>
    </main>
  )
}

function DreamRow({ item, remove }: { item: SavedDream; remove: (id: string) => void }) {
  const { id, dream, createdAt } = item
  const [confirm, setConfirm] = useState(false)
  const [share, setShare] = useState<'copied' | 'large' | { url: string } | null>(null)
  const cancel = useRef<HTMLButtonElement>(null)
  const trash = useRef<HTMLButtonElement>(null)
  const manual = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (share === 'copied') {
      const timer = setTimeout(() => setShare(null), 2500)
      return () => clearTimeout(timer)
    }
    manual.current?.select()
  }, [share])
  useEffect(() => {
    if (confirm) cancel.current?.focus()
  }, [confirm])

  async function copy() {
    try {
      const url = `${location.origin}${location.pathname}#dream=${encodeSharedDream(dream)}`
      setShare((await copyShareLink(url)) ? 'copied' : { url })
    } catch {
      setShare('large')
    }
  }

  return (
    <article className="dream-row">
      <div>
        <span className="pill">本机保存</span>
        <h2>{dream.title}</h2>
        <p>{dream.summary}</p>
        <small>
          {dream.figureName} · {new Date(createdAt).toLocaleString('zh-CN')}
        </small>
      </div>
      <div className="row-actions">
        <button
          type="button"
          aria-label={`试玩《${dream.title}》`}
          onClick={() => navigate(`/play/${id}`)}
        >
          <Play aria-hidden="true" size={16} />
          试玩
        </button>
        <button
          type="button"
          aria-label={`分享链接《${dream.title}》`}
          onClick={() => {
            void copy()
          }}
        >
          <Copy aria-hidden="true" size={16} />
          分享链接
        </button>
        <button
          ref={trash}
          type="button"
          className="danger"
          aria-label={`删除《${dream.title}》`}
          onClick={() => setConfirm(true)}
        >
          <Trash2 aria-hidden="true" size={16} />
          删除
        </button>
      </div>
      {confirm && (
        <div className="action-row compact" role="group" aria-label="确认删除">
          <span>永久删除《{dream.title}》？</span>
          <button
            ref={cancel}
            type="button"
            onClick={() => {
              setConfirm(false)
              trash.current?.focus()
            }}
          >
            取消
          </button>
          <button type="button" onClick={() => remove(id)}>
            确认删除
          </button>
        </div>
      )}
      {share === 'copied' && <p role="status">已复制分享链接</p>}
      {share === 'large' && <p role="alert">梦境过大，无法生成分享链接。</p>}
      {share && typeof share === 'object' && (
        <label>
          自动复制失败，请手动复制
          <input ref={manual} readOnly value={share.url} onFocus={(event) => event.target.select()} />
        </label>
      )}
    </article>
  )
}
