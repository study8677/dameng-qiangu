# 大梦千古

[English](README.md) | [简体中文](README.zh-CN.md)

[![Deploy GitHub Pages](https://github.com/study8677/dameng-qiangu/actions/workflows/deploy.yml/badge.svg)](https://github.com/study8677/dameng-qiangu/actions/workflows/deploy.yml)
[![CI](https://github.com/study8677/dameng-qiangu/actions/workflows/ci.yml/badge.svg)](https://github.com/study8677/dameng-qiangu/actions/workflows/ci.yml)
![License](https://img.shields.io/badge/license-MIT-1c524c)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)
![OpenAI](https://img.shields.io/badge/OpenAI-Structured%20Outputs-111827)

**AI 原生历史互动叙事游戏。** 玩家进入清朝以前伟大历史人物的关键一梦，通过选择改变智慧、胆识、心性、声望、天命偏差，并打出不同结局；用户也可以选择官方人物，或自定义清朝以前历史人物，再用 AI 制作自己的梦境，用链接分享给别人玩。

[在线试玩](https://study8677.github.io/dameng-qiangu/) · [架构说明](docs/ARCHITECTURE.md) · [路线图](docs/ROADMAP.md)

![大梦千古预览](docs/assets/social-preview.svg)

## 这个项目的亮点

很多 AI 叙事产品像聊天，规则不稳定；很多互动小说工具又需要大量手工编排。**大梦千古**把两者拆开：

- AI 只生成结构化 `DreamLevel` 数据，不生成代码。
- 游戏引擎负责节点、选项、数值、结局和分享。
- 官方梦境手写，没配置 AI 后端也能完整游玩。
- 用户生成内容默认保存在本机 `localStorage`，不需要账号和数据库。
- 分享链接直接携带压缩后的梦境 JSON，别人打开就能玩。
- 主题聚焦清朝以前伟大历史人物，不做泛题材扩散。

## MVP 玩法

首批精做 6 个官方梦境：

| 人物 | 朝代 | 官方梦境 |
| --- | --- | --- |
| 孔子 | 春秋 | 《杏坛问礼》 |
| 屈原 | 战国 | 《汨罗醒魂》 |
| 诸葛亮 | 三国 | 《五丈原最后一盏灯》 |
| 李白 | 唐 | 《长安醉月》 |
| 岳飞 | 宋 | 《风波铁马》 |
| 王阳明 | 明 | 《龙场心灯》 |

每个官方梦境有 6 个节点、4 个结局。自定义人物的本地样例有 3 个节点。关卡格式支持 3 至 12 个节点，每个节点有 2 至 4 个选择，包含五维数值和 3 至 6 个可达结局。当前版本还加入了 **“上一念回响”**：每次选择后，玩家会立即看到这次抉择造成的戏剧性后果；结局页也会把整条选择轨迹串起来，让不同路线更有分支感。

## AI 制作梦境

用户可以选择官方人物，也可以自定义清朝以前历史人物，再填写主题、风格、长度和补充设定，让 AI 生成一个可玩的梦境关卡。前端会用 Zod 校验返回结构，校验通过后才保存到本机。

AI 生成被限制为：

- 清朝以前历史人物梦境；
- 官方人物或自定义历史人物；
- 严格结构化 `DreamLevel` JSON；
- 可游玩的节点、选项、数值和结局；
- 生成场景、选项、选择后果和结局文案。

如果没有配置 AI 代理，官方梦境和本地样例仍然可以正常游玩。

## 技术栈

- **前端：** Vite、React、TypeScript、CSS
- **数据校验：** Zod
- **分享：** `lz-string` 压缩 URL hash
- **AI 代理：** Vercel Serverless Function + OpenAI Responses API Structured Outputs
- **测试：** Vitest、Playwright
- **部署：** GitHub Pages

## 本地启动

使用 Node.js 24 和 npm。请在 HTTPS 或 localhost 下运行，以便浏览器生成 UUID 和访问剪贴板。

```bash
npm ci
npm run dev
```

首次浏览器测试前安装 Chromium。依赖和浏览器就绪后，Vitest 和 Playwright 使用本地数据与模拟 AI 响应。审计需要网络。Playwright 测试上一步生成的生产构建。

```bash
npx playwright install chromium
npm run typecheck
npm run lint
npm run test:coverage
npm run build
npm run test:e2e
npm audit --audit-level=high
```

快速运行用 `npm test`。覆盖率门禁要求语句、函数和行各至少 90%，分支至少 85%。存档最多保留 30 条。分享链接携带完整剧情，编码上限 24,000 字符，解压后最多 64,000 字节。

## AI 代理配置

Vite 和 Pages 仅提供静态前端。将本项目部署到 Vercel，在服务端设置 `OPENAI_API_KEY`，可用 `OPENAI_MODEL` 覆盖默认的 `gpt-4o-mini`。参考 [.env.example](.env.example) 和 [安全策略](SECURITY.md)。

- 前端默认请求同源 `/api/generate-dream`。Pages 使用仓库变量 `VITE_AI_PROXY_URL` 指向完整 HTTPS 端点。默认 `VITE_BASE_PATH=./`，修改后需要重新构建。
- 在服务端将 `ALLOWED_ORIGINS` 设为逗号分隔的额外来源，如 `https://study8677.github.io`，不含路径。必须有 Origin。未配置时仅接受同源。
- 私有代理可设置 `DREAM_API_TOKEN`，用户在创建页临时输入访问令牌。切勿输入 OpenAI 密钥或把任何密钥放进 `VITE_*`。
- `TRUST_PROXY` 默认关闭。单进程每 IP 每 10 分钟最多 5 次，每 UTC 日合计最多 500 次。多实例部署需另设共享限额。

## 项目结构

```text
api/generate-dream.ts
src/App.tsx
src/components/    HomePage, DreamCreator, DreamLibrary, DreamPlayer
src/data/          figures.ts, dreams.ts, sample.ts
src/lib/           game.ts, schemas.ts, creation.ts, json.ts, assets.ts
                   aiClient.ts, http.ts, share.ts, storage.ts, router.ts
public/            covers/, favicon.svg, og-preview.png
tests/             unit/, e2e/
```

## 路线图

- **V1：** Supabase 登录、公开梦境广场、点赞、收藏、审核状态。
- **V1.5：** 创作者主页、二创/改编、节点图编辑器、梦境质量评分。
- **V2：** 更多清朝以前人物、隐藏结局、成就系统、人物被动特质。
- **V3：** 创作者市场、商业化实验、完整审核后台。

## 参与贡献

适合贡献的方向：

- 新增清朝以前历史人物官方梦境；
- 优化移动端阅读体验；
- 增加梦境图结构边界校验；
- 扩展分享、制作、游玩的 Playwright 测试；
- 改进英文 README 与官方梦境翻译。

提交 PR 前请先阅读 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 社区文件

- [路线图](docs/ROADMAP.md)
- [架构说明](docs/ARCHITECTURE.md)
- [更新日志](CHANGELOG.md)
- [安全策略](SECURITY.md)
- [行为准则](CODE_OF_CONDUCT.md)

## License

MIT. See [LICENSE](LICENSE).
