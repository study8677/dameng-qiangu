import { Home, Library, PenLine } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { DreamCreator } from './components/DreamCreator'
import { DreamLibrary } from './components/DreamLibrary'
import { PlayPage, SharedPlayPage } from './components/DreamPlayer'
import { HomePage } from './components/HomePage'
import { parseRoute } from './lib/router'

const links = [
  ['home', '#/', Home, '首页'],
  ['create', '#/create', PenLine, '制作梦境'],
  ['mine', '#/mine', Library, '我的梦境'],
] as const

export default function App() {
  const [route, setRoute] = useState(() => parseRoute(location.hash))
  const previous = useRef(route)
  useEffect(() => {
    const change = () => setRoute(parseRoute(location.hash))
    window.addEventListener('hashchange', change)
    return () => window.removeEventListener('hashchange', change)
  }, [])
  useEffect(() => {
    const main = document.querySelector('main')
    document.title = `${main?.querySelector('h1')?.textContent ?? '梦境'} · 大梦千古`
    if (previous.current === route) return
    previous.current = route
    main?.focus({ preventScroll: true })
    document.documentElement.scrollTop = 0
  }, [route])

  return (
    <div className="app-shell">
      <button className="skip" type="button" onClick={() => document.querySelector('main')?.focus()}>
        跳到主内容
      </button>
      <header className="topbar">
        <a className="brand" href="#/">
          <span className="brand-mark">梦</span>
          <span>
            <strong>大梦千古</strong>
            <small>AI 历史伟人梦境</small>
          </span>
        </a>
        <nav aria-label="主导航">
          {links.map(([name, href, Icon, label]) => (
            <a key={name} href={href} aria-current={route.name === name ? 'page' : undefined}>
              <Icon aria-hidden="true" size={17} />
              {label}
            </a>
          ))}
        </nav>
      </header>
      {route.name === 'home' && <HomePage />}
      {route.name === 'create' && <DreamCreator key={route.figure} initialFigure={route.figure} />}
      {route.name === 'mine' && <DreamLibrary />}
      {route.name === 'play' && <PlayPage dreamId={route.dreamId} />}
      {route.name === 'shared' && <SharedPlayPage encoded={route.encoded} />}
    </div>
  )
}
