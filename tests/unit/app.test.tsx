import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import App from '../../src/App'
import { DreamPlayer } from '../../src/components/DreamPlayer'
import { officialDreams } from '../../src/data/dreams'
import { encodeSharedDream } from '../../src/lib/share'
import { readDreams, saveGeneratedDream, storageKey } from '../../src/lib/storage'
import { at, dream, hangingFetch } from './fixtures'

function go(hash: string) {
  act(() => {
    history.replaceState(null, '', '/' + hash)
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  })
}
function open(hash: string) {
  go(hash)
  return render(<App />)
}
const button = (name: string | RegExp) => screen.getByRole('button', { name })
const change = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
const click = (name: string | RegExp) => fireEvent.click(button(name))
const local = '保存本地样例'
const generate = '生成梦境'

beforeEach(() => {
  localStorage.clear()
  vi.stubGlobal('fetch', vi.fn())
})

it('renders catalog and navigates via keyboard, links and quick actions', async () => {
  const user = userEvent.setup()
  open('#/')
  expect(screen.getByRole('navigation', { name: '主导航' })).toBeVisible()
  expect(screen.getByRole('link', { name: '首页' })).toHaveAttribute('aria-current', 'page')
  expect(screen.getAllByText('游玩默认梦境')).toHaveLength(6)
  click('跳到主内容')
  expect(screen.getByRole('main')).toHaveFocus()
  await user.click(screen.getByRole('link', { name: '制作梦境' }))
  expect(await screen.findByLabelText('历史人物')).toHaveValue('zhugeliang')
  go('#/create?figure=quyuan')
  expect(screen.getByLabelText('历史人物')).toHaveValue('quyuan')
  go('#/create?figure=libai')
  expect(screen.getByLabelText('历史人物')).toHaveValue('libai')
  go('#/mine')
  expect(screen.getByText('还没有自己的梦境')).toBeVisible()
  click('开始制作')
  expect(await screen.findByLabelText('历史人物')).toBeVisible()
})

it.each([
  ['进入梦境', '#/play/official-zhugeliang'],
  ['游玩默认梦境', '#/play/official-confucius'],
  ['基于此人制作', '#/create?figure=confucius'],
  ['AI 制作自己的梦境', '#/create'],
  ['查看本机保存', '#/mine'],
])('routes from %s', (label, hash) => {
  open('#/')
  fireEvent.click(at(screen.getAllByRole('button', { name: label })))
  expect(location.hash).toBe(hash)
})

it('moves focus, shows one heading and resets across direct play switches and restart', () => {
  open('#/play/official-confucius')
  expect(screen.getByRole('meter', { name: '智慧' })).toHaveAttribute('value', '62')
  click(/入朝正名/)
  expect(screen.getByText('君前论政')).toHaveFocus()
  expect(screen.getByText('上一念回响')).toBeVisible()
  click(/严刑止乱/)
  expect(screen.getByText('礼成空壳')).toHaveFocus()
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  go('#/play/official-zhugeliang')
  expect(document.title).toContain('五丈原')
  expect(screen.getByText(/第 1 念/)).toBeVisible()
  expect(screen.queryByText('梦醒时分')).toBeNull()
  click(/出山相助/)
  click('重新入梦')
  expect(screen.getByText(/第 1 念/)).toBeVisible()
  expect(screen.queryByText('上一念回响')).toBeNull()
})

it('resets even when a mounted player receives a different level', () => {
  const view = render(<DreamPlayer dream={dream} />)
  click(/入朝正名/)
  view.rerender(<DreamPlayer dream={at(officialDreams, 1)} />)
  expect(screen.getByText(/第 1 念/)).toBeVisible()
})
it('treats distinct shares with the same ID as different sessions', () => {
  open('#dream=' + encodeSharedDream(dream))
  expect(screen.getByText('分享梦境')).toBeVisible()
  click(/入朝正名/)
  go('#dream=' + encodeSharedDream({ ...dream, title: '第二梦' }))
  expect(screen.getByText('第二梦')).toBeVisible()
  expect(screen.getByText(/第 1 念/)).toBeVisible()
  go('#dream=bad')
  expect(screen.getByText('分享链接无效')).toBeVisible()
  click('回到首页')
  go('#/play/unknown')
  expect(screen.getByText('没有找到这个梦境')).toBeVisible()
  click('回到首页')
  expect(location.hash).toBe('#/')
})

it('rejects oversized or blank fields and explains the failing control', () => {
  open('#/create')
  for (const value of [' ', 'a'.repeat(41)]) {
    change('梦境主题', value)
    click(local)
    expect(screen.getByRole('alert')).toHaveTextContent('主题')
    expect(screen.getByLabelText('梦境主题')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText('梦境主题')).toHaveAccessibleDescription(/主题/)
  }
  change('梦境主题', '灯')
  click('自定义人物')
  change('人物姓名', '苏'.repeat(25))
  click(generate)
  expect(screen.getByRole('alert')).toHaveTextContent('姓名')
  change('人物姓名', '苏轼')
  change('所处时代', '清朝')
  click(local)
  expect(screen.getByRole('alert')).toHaveTextContent('清朝以前')
  change('所处时代', '北宋')
  change('人物标签', '一,二,三,四,五,六,七')
  click(local)
  expect(screen.getByRole('alert')).toHaveTextContent('标签')
  expect(fetch).not.toHaveBeenCalled()
  expect(readDreams().items).toEqual([])
})

it('saves playable custom samples with bounded titles and fresh IDs', async () => {
  open('#/create')
  click('自定义人物')
  change('人物姓名', '名'.repeat(24))
  change('所处时代', '宋')
  change('梦境主题', '梦'.repeat(40))
  change('人物简介', '在江边')
  change('人物标签', '诗人、学者')
  click(local)
  click(local)
  const { items } = readDreams()
  expect(items).toHaveLength(2)
  expect(at(items).dream.title).toHaveLength(50)
  expect(at(items).dream.tags).toEqual(['诗人', '学者'])
  click('立即试玩')
  expect(await screen.findByText('梦门初启')).toBeVisible()
  click(/暂避锋芒/)
  expect(screen.getByText('暗处余声')).toBeVisible()
  click('制作自己的梦')
  expect(location.hash).toBe('#/create')
})

it('surfaces write errors and catches unexpected local sample failures', () => {
  open('#/create')
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('', 'QuotaExceededError')
  })
  click(local)
  expect(screen.getByRole('alert')).toHaveTextContent('空间不足')
  vi.spyOn(crypto, 'randomUUID').mockImplementation(() => {
    throw new Error('internal')
  })
  click(local)
  expect(screen.getByRole('alert')).toHaveTextContent('制作失败')
})

it('locks form, prevents duplicate submission and ignores late completion after cancel', async () => {
  const pending = Promise.withResolvers<Response>()
  const request = vi
    .fn<typeof fetch>()
    .mockReturnValueOnce(pending.promise)
    .mockResolvedValueOnce(Response.json({ dream }))
  vi.stubGlobal('fetch', request)
  open('#/create')
  change('历史人物', 'libai')
  change('风格', '诗意')
  change('长度', '中篇')
  change('补充设定', '月')
  click(generate)
  expect(button(local)).toBeDisabled()
  expect(screen.getByLabelText('历史人物')).toBeDisabled()
  const form = button(generate).closest('form')
  if (!form) throw new Error('Missing form')
  fireEvent.submit(form)
  expect(request).toHaveBeenCalledTimes(1)
  click('取消生成')
  expect(at(request.mock.calls)[1]?.signal?.aborted).toBe(true)
  click(generate)
  expect(await screen.findByRole('status')).toHaveTextContent('已保存')
  await act(async () => {
    pending.resolve(Response.json({ dream: { ...dream, id: 'late' } }))
    await pending.promise
  })
  expect(readDreams().items).toHaveLength(1)
  expect(at(readDreams().items).id).toBe(dream.id)
})

it('aborts on unmount and maps network failures to a local fallback', async () => {
  const request = vi.fn(hangingFetch)
  vi.stubGlobal('fetch', request)
  open('#/create')
  click(generate)
  go('#/mine')
  expect(at(request.mock.calls)[1].signal?.aborted).toBe(true)
  click('制作新梦')
  await screen.findByLabelText('历史人物')
  request.mockResolvedValueOnce(new Response('server detail', { status: 400 }))
  click(generate)
  expect(await screen.findByRole('alert')).toHaveTextContent('保存本地样例')
  click(local)
  click('去复制分享链接')
  expect(await screen.findByRole('button', { name: /试玩《/ })).toBeVisible()
  click(/试玩/)
  expect(await screen.findByText('本机梦境')).toBeVisible()
})

it('shows clipboard feedback, manual fallback and inline deletion confirmation', async () => {
  const writeText = vi
    .fn<(url: string) => Promise<void>>()
    .mockResolvedValueOnce(undefined)
    .mockRejectedValueOnce(new Error())
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  saveGeneratedDream({ ...dream, id: 'saved' })
  open('#/mine')
  click(/分享链接/)
  expect(await screen.findByRole('status')).toHaveTextContent('已复制')
  click(/分享链接/)
  expect(await screen.findByLabelText(/手动复制/)).toHaveValue(at(writeText.mock.calls)[0])
  click(/删除《/)
  expect(button('取消')).toHaveFocus()
  click('取消')
  expect(button(/删除《/)).toHaveFocus()
  click(/删除《/)
  expect(readDreams().items).toHaveLength(1)
  click('确认删除')
  expect(screen.getByText('还没有自己的梦境')).toBeVisible()
  expect(readDreams().items).toHaveLength(0)
})
it('refreshes on storage events and handles delete failure', async () => {
  open('#/mine')
  saveGeneratedDream(dream)
  await act(() => window.dispatchEvent(new StorageEvent('storage', { key: storageKey })))
  await waitFor(() => expect(button(/删除《/)).toBeVisible())
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error()
  })
  click(/删除《/)
  click('确认删除')
  expect(screen.getByRole('alert')).toHaveTextContent('隐私')
})
