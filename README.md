# Dameng Qiangu

[English](README.md) | [简体中文](README.zh-CN.md)

[![Deploy GitHub Pages](https://github.com/study8677/dameng-qiangu/actions/workflows/deploy.yml/badge.svg)](https://github.com/study8677/dameng-qiangu/actions/workflows/deploy.yml)
[![CI](https://github.com/study8677/dameng-qiangu/actions/workflows/ci.yml/badge.svg)](https://github.com/study8677/dameng-qiangu/actions/workflows/ci.yml)
![License](https://img.shields.io/badge/license-MIT-1c524c)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)
![OpenAI](https://img.shields.io/badge/OpenAI-Structured%20Outputs-111827)

**AI-native historical interactive fiction.** Enter the dreams of great pre-Qing historical figures, make hard choices at the turning points of their lives, and create your own shareable dream levels with AI. Creators can start from the official cast or define a custom pre-Qing historical figure.

[Play the live demo](https://study8677.github.io/dameng-qiangu/) · [Read the architecture](docs/ARCHITECTURE.md) · [View the roadmap](docs/ROADMAP.md)

![Dameng Qiangu preview](docs/assets/social-preview.svg)

## Why It Is Different

Most AI story products feel like chat. Most interactive fiction tools require a lot of authoring work. Dameng Qiangu sits between them:

- AI generates structured `DreamLevel` data, not executable code.
- A deterministic game engine owns nodes, choices, stats, endings, and sharing.
- Official dreams are hand-authored, so the game is playable without any AI proxy.
- User-created dreams stay in `localStorage` by default and can be shared through compressed URL links.
- The theme is intentionally focused: great historical figures before the Qing dynasty.

## Gameplay

The MVP ships with six official dreams:

| Figure | Era | Official dream |
| --- | --- | --- |
| Confucius | Spring and Autumn | `Apricot Altar: Asking Ritual` |
| Qu Yuan | Warring States | `The Waking Soul at Miluo` |
| Zhuge Liang | Three Kingdoms | `The Last Lamp at Wuzhang Plains` |
| Li Bai | Tang | `Drunken Moon over Chang'an` |
| Yue Fei | Song | `Iron Cavalry at Wind-Wave Pavilion` |
| Wang Yangming | Ming | `The Heart-Lamp at Longchang` |

Each official dream has six nodes and four endings. Custom local samples have three nodes. The level format supports 3–12 nodes, 2–4 choices per node, five stats and 3–6 reachable endings. Every choice now produces an immediate story consequence called **Echo of the Last Thought**, so different routes feel more dramatic even before the final ending.

## AI Dream Creator

Creators choose an official figure or define a custom pre-Qing historical figure, then set the theme, tone, length, and extra notes. The Vercel API proxy asks OpenAI for strict JSON and the frontend validates the result with Zod before saving it.

The AI is limited to:

- pre-Qing historical figure dreams,
- official or custom historical figures,
- structured `DreamLevel` JSON,
- playable branching nodes and endings,
- narrative text only, never executable logic.

Without a configured AI proxy, players can still play official dreams and save a local sample dream.

## Tech Stack

- **Frontend:** Vite, React, TypeScript, CSS
- **Validation:** Zod schemas for all dream data
- **Sharing:** `lz-string` compressed URL hash payloads
- **AI proxy:** Vercel Serverless Function + OpenAI Responses API Structured Outputs
- **Testing:** Vitest and Playwright
- **Hosting:** GitHub Pages for the static app

## Quick Start

Use Node.js 24 and npm. Serve over HTTPS or localhost for browser UUIDs and clipboard access.

```bash
npm ci
npm run dev
```

Install Chromium once before browser tests. After setup, Vitest and Playwright use local fixtures and mocked AI responses. The audit requires network access. Playwright serves the preceding production build.

```bash
npx playwright install chromium
npm run typecheck
npm run lint
npm run test:coverage
npm run build
npm run test:e2e
npm audit --audit-level=high
```

Run `npm test` for a quick pass. Coverage gates require 90% statements, functions and lines and 85% branches globally. The library retains 30 saves. Shares include the whole story, up to 24,000 encoded characters and 64,000 decoded bytes.

## AI proxy setup

Vite and Pages serve the static frontend. Deploy the project to Vercel and set `OPENAI_API_KEY` on the server. `OPENAI_MODEL` defaults to `gpt-4o-mini`. See [.env.example](.env.example) and [security guidance](SECURITY.md).

- The browser calls same-origin `/api/generate-dream` by default. For Pages set the repository variable `VITE_AI_PROXY_URL` to the full HTTPS endpoint. `VITE_BASE_PATH` defaults to `./`. Rebuild after changes.
- Set server-side `ALLOWED_ORIGINS` to a comma-separated list of extra origins such as `https://study8677.github.io`, without paths. An Origin is required. The default allows only same-origin requests.
- For private access set `DREAM_API_TOKEN` and enter the access token at runtime in the creator. Never enter an OpenAI key there or put secrets into `VITE_*`.
- `TRUST_PROXY` defaults to false. Each process admits five requests per IP per ten minutes and 500 per UTC day overall. Configure a shared quota for multi-instance deployments.

## Project structure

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

## Roadmap

- **V1:** Supabase login, public dream plaza, likes, collections, moderation states.
- **V1.5:** Creator pages, remix flow, graph editor, quality scoring.
- **V2:** More pre-Qing figures, hidden endings, achievements, figure traits.
- **V3:** Creator marketplace, monetization experiments, full moderation workflow.

## Contributing

Good first contributions:

- Add a new pre-Qing official dream.
- Improve the mobile reading experience.
- Add validation for edge-case dream graphs.
- Expand Playwright coverage for sharing and creation flows.
- Improve English translations for the official dreams.

Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request.

## Community

- [Roadmap](docs/ROADMAP.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Changelog](CHANGELOG.md)
- [Security](SECURITY.md)
- [Code of Conduct](CODE_OF_CONDUCT.md)

## License

MIT. See [LICENSE](LICENSE).
