import { coverUrl } from '../lib/assets'
import { Database, PenLine, Play, Sparkles } from 'lucide-react'
import { figures } from '../data/figures'
import { officialDreamById } from '../data/dreams'
import { navigate } from '../lib/router'

export function HomePage() {
  return (
    <main tabIndex={-1} className="page">
      <section className="intro-grid">
        <div className="intro-copy">
          <p className="eyebrow">清朝以前 · 历史伟人 · 选择闯关</p>
          <h1>进入伟人的梦，在关键一念里改写命运。</h1>
          <p className="lede">
            选择孔子、屈原、诸葛亮、李白、岳飞、王阳明，附身到他们的人生梦境中。
            每一次抉择都会改变智慧、胆识、心性、声望与天命偏差，并通向不同结局。
          </p>
          <div className="action-row">
            <button className="primary" type="button" onClick={() => navigate('/create')}>
              <Sparkles aria-hidden="true" size={18} />
              AI 制作自己的梦境
            </button>
            <button className="secondary" type="button" onClick={() => navigate('/mine')}>
              <Database aria-hidden="true" size={18} />
              查看本机保存
            </button>
          </div>
        </div>
        <div className="featured-panel">
          <img src={coverUrl('covers/zhugeliang.svg')} alt="诸葛亮梦境封面" />
          <div>
            <span>推荐梦境</span>
            <h2>五丈原最后一盏灯</h2>
            <p>北伐未竟，星火将熄。你要稳扎稳打、强行决战，还是传下遗策？</p>
            <button type="button" onClick={() => navigate('/play/official-zhugeliang')}>
              <Play aria-hidden="true" size={16} />
              进入梦境
            </button>
          </div>
        </div>
      </section>

      <section className="section-heading">
        <div>
          <p className="eyebrow">官方默认梦境</p>
          <h2>先从六位人物开始</h2>
        </div>
        <p>每个官方梦境 6 个节点、4 个结局。无需 AI 也能完整游玩。</p>
      </section>

      <section className="figure-grid">
        {figures.map((figure) => {
          const dream = officialDreamById.get(figure.officialDreamId)
          return (
            <article className="figure-card" key={figure.id}>
              <img src={coverUrl(figure.cover)} alt={`${figure.name}封面`} />
              <div className="figure-card-body">
                <div className="card-meta">
                  <span>{figure.era}</span>
                  <span>{figure.tags.join(' / ')}</span>
                </div>
                <h3>{figure.name}</h3>
                <p>{figure.summary}</p>
                <div className="card-actions">
                  <button
                    className="primary small"
                    type="button"
                    onClick={() => navigate(`/play/${figure.officialDreamId}`)}
                  >
                    <Play aria-hidden="true" size={15} />
                    游玩默认梦境
                  </button>
                  <button
                    className="secondary small"
                    type="button"
                    onClick={() => navigate(`/create?figure=${figure.id}`)}
                  >
                    <PenLine aria-hidden="true" size={15} />
                    基于此人制作
                  </button>
                </div>
                {dream && <small className="dream-title">《{dream.title}》</small>}
              </div>
            </article>
          )
        })}
      </section>
    </main>
  )
}
