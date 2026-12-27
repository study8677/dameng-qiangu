# Architecture

The Vite build serves a static React app under a relative base. Hash routes keep the same entry document on GitHub Pages. The optional Node 24 function runs separately on Vercel. Official play, template creation and share playback work without an AI service.

## Data flow

```text
src/data/figures.ts + dreams.ts    -> HomePage -> DreamPlayer
DreamCreator -> data/sample.ts    -> validated save -> DreamLibrary
DreamCreator -> lib/aiClient.ts   -> api/generate-dream.ts -> OpenAI Responses
              <- validated level <- validated narrative + server metadata
DreamLibrary -> lib/share.ts      -> #dream=... -> validated level -> DreamPlayer
```

- `src/App.tsx` and `src/lib/router.ts` own navigation, page title and focus. The creator remounts for a different selected figure. A player session is keyed by level ID and a shared page also uses the fragment, so different links with equal IDs start fresh.
- `src/lib/game.ts` applies immutable choices, clamps five stats to 0–100 and rejects incomplete moves. Graph validation checks a node start, globally distinct node and ending IDs, distinct choices per node, known targets and at least three endings. A depth-first traversal rejects back edges and unreachable content. Every node has outgoing choices, so every path terminates.
- `src/lib/schemas.ts` defines strict Zod objects for `dream-level-v1`. A level has 3–12 nodes, 2–4 choices per node, 3–6 endings and one of six bundled covers. All official levels have six nodes and four endings. Local samples reuse the selected official story or a three-node custom template. Each official choice carries its own consequence.
- `src/lib/creation.ts` validates both local and AI settings. The wire object contains `figure` (id, name, era, tags, summary, cover), theme, style, length and notes. Limits are 80 for the figure ID, 24 for name, 20 for era, 1–6 tags of up to 12 each, 160 for summary, 40 for theme and 300 for notes. Text limits count UTF-16 code units. Whitespace and control characters are normalized. Official identities come from the catalog.
- `api/generate-dream.ts` checks origin, optional credentials, request limits and quotas. Model instructions live outside the delimited user JSON. Zod generates the strict narrative JSON Schema, including required numeric effects. The proxy parses output text in either Responses format, validates the narrative, adds identity, UUID and source, then validates the complete graph. The browser independently validates the response before saving.
- `src/lib/http.ts` enforces a total deadline of 24 seconds upstream and 35 seconds in the browser. It limits response streams to 256 KiB and 128 KiB respectively. Each layer can retry once on a network failure, 429 or 5xx with a minimum 300 ms delay, respecting Retry-After within the remaining budget. The proxy returns a 60-second Retry-After on upstream failure to prevent a second round of paid retries. Cancellation aborts browser fetch or backoff, but an already admitted server operation can finish. The creator ignores stale completions.
- `src/lib/share.ts` uses the lz-string URI format with a bounded decoder. It checks input length, limits expansion as codes arrive and measures UTF-8 bytes before parsing. `src/lib/json.ts` rejects nesting deeper than 16 and reserved prototype keys. Clipboard denial exposes a selectable read-only input.
- `src/lib/storage.ts` reads the legacy array at `dameng-qiangu:saved-dreams:v1` and writes a version 2 envelope with an items array on the next successful mutation. Records are validated separately, invalid or duplicate entries are skipped and the newest 30 saves retained. Unparseable JSON is preserved under the same key with `:corrupted-backup` appended before recovery. Storage events trigger a fresh read.

## Verification and delivery

TypeScript checks the full project and separate browser and Node environments. ESLint uses strict type-aware rules and JSX accessibility checks. Vitest covers application and API sources except bootstrap, declarations, types and test setup. Global minimums are 90% for statements, functions and lines and 85% for branches. Library minimums are 95/90/95/95, API 90/85/95/90 and React 80/75/80/80 in statement, branch, function and line order.

Pull requests and manual CI runs use `.github/workflows/ci.yml`. Pushes to main or master and manual deployments call the same checks before uploading the tested build. Playwright runs against Vite preview with mocked generation. Only the downstream Pages deployment job has write permissions. See [security guidance](../SECURITY.md) for deployment limits.
