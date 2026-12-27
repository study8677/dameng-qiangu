import { expect, test } from '@playwright/test'
import { officialDreams } from '../../src/data/dreams'

test('plays Zhuge Liang official dream to an ending', async ({ page }) => {
  await page.goto('/#/play/official-zhugeliang')
  await expect(page.getByRole('heading', { name: '五丈原最后一盏灯' })).toBeVisible()

  for (const label of ['出山相助', '联吴抗曹', '借势火攻', '明法治蜀', '鞠躬尽瘁', '传下遗策']) {
    await page.getByRole('button', { name: new RegExp(label) }).click()
  }

  await expect(page.getByRole('heading', { name: '遗策流光' })).toBeVisible()
})

test('creates a local sample and opens it from mine page', async ({ page }) => {
  await page.goto('/#/create')
  await page.getByRole('button', { name: /保存本地样例/ }).click()
  await page.getByRole('button', { name: /去复制分享链接/ }).click()
  await expect(page.getByRole('heading', { name: '我的梦境' })).toBeVisible()
  await page.getByRole('button', { name: '试玩' }).first().click()
  await expect(page.getByText('本机梦境')).toBeVisible()
})

test('creates a custom historical figure local sample', async ({ page }) => {
  await page.goto('/#/create')
  await page.getByRole('button', { name: '自定义人物' }).click()
  await page.getByLabel('人物姓名').fill('苏轼')
  await page.getByLabel('所处时代').fill('北宋')
  await page.getByLabel('人物标签').fill('词人,文臣')
  await page.getByLabel('梦境主题').fill('乌台诗案后的旷达之梦')
  await page.getByRole('button', { name: /保存本地样例/ }).click()
  await page.getByRole('button', { name: /去复制分享链接/ }).click()
  await expect(page.getByRole('heading', { name: '我的梦境' })).toBeVisible()
  await expect(page.getByRole('heading', { name: '苏轼 · 乌台诗案后的旷达之梦' })).toBeVisible()
  await page.getByRole('button', { name: '试玩' }).first().click()
  await expect(page.getByRole('heading', { name: '苏轼 · 乌台诗案后的旷达之梦' })).toBeVisible()
})

test('resets on a direct dream switch and moves focus to the current node', async ({ page }) => {
  await page.goto('/#/play/official-confucius')
  await page.getByRole('button', { name: /入朝正名/ }).click()
  await expect(page.getByText('君前论政')).toBeFocused()
  await page.goto('/#/play/official-zhugeliang')
  await expect(page.getByText(/第 1 念/)).toBeVisible()
  await expect(page.getByText('上一念回响')).toHaveCount(0)
  await page.getByRole('button', { name: /出山相助/ }).click()
  await page.getByRole('button', { name: '重新入梦' }).click()
  await expect(page.getByText(/第 1 念/)).toBeVisible()
})

test('replays a share in a new page and confirms deletion of the original', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/#/create')
  await page.getByText('自定义人物', { exact: true }).click()
  await page.getByRole('button', { name: '保存本地样例' }).click()
  await page.getByText('去复制分享链接').click()
  await page.getByRole('button', { name: /分享链接/ }).click()
  await expect(page.getByRole('status')).toContainText('已复制')
  const link = await page.evaluate(() => navigator.clipboard.readText())
  expect(link).toContain('#dream=')
  const second = await context.newPage()
  await second.goto(link)
  await expect(second.getByText('分享梦境')).toBeVisible()
  await second.getByRole('button', { name: /直面危局/ }).click()
  await second.getByRole('button', { name: /孤注一掷/ }).click()
  await expect(second.getByText('一念开山')).toBeVisible()
  await expect(second.locator('h1')).toHaveCount(1)
  await page.getByRole('button', { name: /删除《/ }).click()
  await expect(page.getByRole('button', { name: '取消' })).toBeFocused()
  await page.getByText('确认删除').click()
  await expect(page.getByText('还没有自己的梦境')).toBeVisible()
  await second.goto('/#dream=bad')
  await expect(second.getByText('分享链接无效')).toBeVisible()
})

test('keyboard navigation and narrow screen do not overflow', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 720 })
  await page.goto('/')
  await page.keyboard.press('Tab')
  await expect(page.getByText('跳到主内容')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('main')).toBeFocused()
  await expect(page.locator('.featured-panel img')).toHaveJSProperty('complete', true)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
})

for (const status of [200, 400, 504]) {
  test(`AI proxy mock ${status} with local fallback`, async ({ page }) => {
    await page.goto('/#/create')
    const origin = new URL(page.url()).origin
    // The proxy URL is baked into dist and may be absent from the test environment.
    const matchesProxy = (url: URL) => url.pathname === '/api/generate-dream' || url.origin !== origin
    let posts = 0
    await page.route(matchesProxy, async (route) => {
      const method = route.request().method()
      if (method === 'OPTIONS') {
        return route.fulfill({
          status: 204,
          headers: {
            'Access-Control-Allow-Origin': origin,
            'Access-Control-Allow-Methods': 'POST, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type, Authorization',
          },
        })
      }
      if (method !== 'POST') return route.abort()
      posts++
      await route.fulfill({
        status,
        headers: {
          'Access-Control-Allow-Origin': origin,
          'Access-Control-Expose-Headers': 'Retry-After',
          'Retry-After': '60',
        },
        json:
          status === 200
            ? { dream: { ...officialDreams[0], id: 'generated', source: 'ai' } }
            : { error: 'private' },
      })
    })
    await page.getByRole('button', { name: '生成梦境' }).click()
    if (status !== 200) {
      await expect(page.getByRole('alert')).toContainText(status === 504 ? '超时' : '本地样例')
      await page.getByRole('button', { name: '保存本地样例' }).click()
    }
    await expect(page.getByRole('status')).toContainText('已保存')
    expect(posts).toBe(1)
  })
}
