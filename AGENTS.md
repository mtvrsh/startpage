# Startpage — Agent Instructions

Cross-cutting invariants, commands, and pointers; implementation details live in code comments.

## Commands / setup

- Node **26** everywhere (CI pins it). Install both packages: `npm ci` and `npm ci --prefix startpage-api`. The API install is needed for root `vitest` runs too: `tests/worker.test.ts` mocks the resolved `startpage-api/node_modules/youtubei.js/...` path.
- `npm run dev` (Vite; does **not** serve the built SW or the CSP meta tag, so not every bug shows up here).
- `npm run build` → `dist/`; verify with `npm run preview`. CI sets `VITE_GIT_COMMIT`; set it yourself for local builds when checking `config.version` or the SW cache name (there is no fallback).
- `npm run check` = `svelte-check` + `tsc -p tsconfig.node.json`. The latter is `composite` and regenerates the gitignored `src/constants.d.ts`.
- `npm test` is `vitest` (watch mode in a TTY). Use `npx vitest run` for one-shot runs, `npx vitest run tests/feed.test.ts` for one file, `-t "<name>"` to filter. Worker tests live in root `tests/` too.
- Formatting: `npx prettier --write .` / `npx prettier --check .`.
- Definition of done: `npm run check && npx vitest run && npx prettier --check .`
- `npm run screenshot` regenerates `.github/screenshot.webp` (plus `settings`, `search`, `mobile` variants) in headless Firefox; pass scenario names as args (`npm run screenshot settings search mobile`, default `main`) and keep port 5173 free. Needs `firefox` + `cwebp` on PATH and network access (live URLs in `scripts/screenshot/config.json`). Scrollbars are hidden only by injected CSS, never in the app.
- `scripts/healthcheck.ts` probes Piped/Invidious manually; Node 26 strips its types natively: `node scripts/healthcheck.ts [--piped|--invidious]`.
- Generated, do not hand-edit: `src/constants.d.ts`, `vite.config.d.ts`, `startpage-api/worker-configuration.d.ts` (tracked), `dist/`.
- Do not deploy or push unless asked.

## Layout & entry points

- `src/main.ts` mounts `App.svelte` (navaid router, global subscriptions, SW registration, settings overlay, dock). Base path `/startpage` (`src/constants.ts`).
- No top nav. `Home.svelte` shows Channels/Bookmarks/Feeds; below `xl` only the selected column plus a bottom tab bar.
- `Column.svelte` is the shared shell (header + actions + `+` toggle + form slot + scroll body). Shared `.column__*`/`.button` primitives live in `src/app.scss`, their look from `_mixins.scss`.
- `Dock.svelte`: bottom-right search/settings buttons; `s` opens search, `,` opens settings. `SearchPalette.svelte` is mounted globally in `App.svelte` but renders only when `app.searchOpen`.
- `FilterDropdown.svelte` is shared by both feed columns: failing items show a red square on the collapsed toggler and their error in the entries area.
- `specs/` holds verified findings and proposals (UI review with settled decisions, Invidious feasibility/caveats, YouTube title-localization root cause); check there before re-deriving them.

## State & persistence

- Stores in `src/share/`: `config`, `status`, `channels`, `bookmarks`, `feeds` (Svelte writables). `src/lib/state/app.svelte.ts` holds `$state` UI flags (`route`, `filter`, `feedFilter`, `searchOpen`).
- Which idiom: shared **app data** is a store in `src/share/` because it needs persistence, `get()` inside plain TS modules, and derived stores (`backend`); transient **UI flags** are `$state` in `src/lib/state/*.svelte.ts`. Don't duplicate a value in both, and update store values immutably (`new Map(...)`, spread objects) — subscribers are notified for objects either way, so in-place mutation hides bugs until someone compares references.
- `Config`/`Status`/`Channels`/`Feeds` extend `LocalStorage`: must define `static LS_NAME`, `get()` returns `undefined` on parse error, `saveOnUpdate()` persists every change. `Bookmarks` is the exception — manual `subscribeToLocalStorage()` with Map serialization. Persistence is wired once in `src/main.ts`, not from component init.
- `channels`/`feeds` hold `Map`s; `channelStates`, `entries`, `feedStates` are memory-only. Loading comes from `status.feed.fetching.now`, not a per-channel state.

## Store validation

- Stored/imported data is untrusted. Each store has one total parser (`parseConfig`, `parseBookmarks`, `Channels.parseStored`, `Feeds.parseStored`, `parseStoredStatus`) that never throws: bad entries are skipped, missing fields default (`src/util/validate.ts`).
- The same parser powers lenient boot hydration and strict `restore`/import (which reports an `issues` array).
- A missing/empty channel `url` is valid legacy data — rejecting it deletes channels on boot. `parseConfig` requires integer numbers; `readCount` (`src/share/config.ts`) owns fallback/clamping.
- `SettingsGeneral.importConfig` validates every section before applying any and rejects a payload with `issues` wholesale; absent sections stay untouched. `buildConfigFile()` (`src/share/config-file.ts`) exports through the same parsers so exports always re-import.

## Routing

- Routes in `src/routes.ts` (navaid). `/settings` is a modal overlay over a still-mounted `Home`; legacy `/settings/channels` and `/settings/bookmarks` redirect there. Close (button/Escape/configured key/backdrop) returns home; deep links keep the real route.
- GitHub Pages SPA fallback: `public/404.html` stores the path in localStorage, read by `src/util/github.ts`.

## Backend

- Two sources: Piped (public instances) and `startpage-api` (YouTube.js on a Cloudflare Worker in `startpage-api/`). Before touching the worker read `startpage-api/README.md` (egress/SSRF, `ALLOWED_ORIGINS`, rate budget, deploys) and `startpage-api/AGENTS.md`, then fetch current Workers docs instead of relying on memory.
- Worker bindings: run `npx wrangler types` inside `startpage-api/` after editing `wrangler.jsonc`. Deploys are manual and tagged with the short commit hash + `-dirty`; `npm run deploy -- --dry-run` checks the tag without uploading (the `--` matters).
- `src/lib/api/backend.ts`: `Backend` interface + `backends` record keyed by each class's `static name`; `backend` is a derived store. `BACKEND_TYPES`/`InstanceType`/`isInstanceType` live in the leaf `backend-types.ts` to avoid a config cycle; `Record<InstanceType, …>` makes the compiler enforce parity.
- **Rate budget:** one shared `FEED_LIMIT` in `startpage-api/wrangler.jsonc` throttles every route. A page load fires one request per channel plus one per feed in parallel, deliberately unpaced. `Channels.refetch`/`Feeds.refetch` are single-flight: non-reload callers join the run in flight, `reload: true` is chained after it. Don't add pacing without checking the budget.
- **Caching:** worker listings carry a private max-age; `StartpageBackend` sends `cache: reload ? 'reload' : 'default'` so sync/expired lifetime bypasses the browser cache. Keep the worker TTL and default `cacheLifetimeInMinutes` in sync; the SW does no runtime caching.
- **Shorts:** `getPlaylist()`/`getChannel()` pages containing `ShortsLockupView` items (no duration/date) are re-fetched with a continuation token in `startpage-api/src/playlist-continuation.ts` (field 35 / `playlistId`). Mixed pages take the continuation; all-LockupView pages keep one request.

Adding a backend:

1. `src/lib/api/<name>-backend.ts` with `static name = '<name>' as const`.
2. Add to `BACKEND_TYPES` and register in `backends` (compiler enforces parity).
3. UI string in `src/share/strings.ts`.
4. `CASES` + route adapter in `tests/backend-contract.test.ts`.
5. `backendLabel` entry in `SettingsGeneral.svelte`.
6. `{#if}` settings block if it needs unique config fields.

## UI / SCSS (test-enforced)

- `tests/style-tokens.test.ts` scans component sources: `font-size` must use `$font-size-*`, `line-height` must use `$line-height-*`, no hardcoded colors (`#hex`, `rgb(a)`, `hsl(a)`), and **no `font-weight` in components at all** — global tokens own it.
- Color tokens name roles: `accent`/`error` are fills, `accent-text`/`error-text` readable labels, `on-accent`/`on-accent-light`/`on-error` fixed contrast foregrounds. Muted text and disabled controls both use `--color-fg-inactive` (single de-emphasis grey; `$inactive-opacity` is only the idle dock fade).
- Themes: `src/lib/scss/_themes.scss` maps palette/mode pairs (gruvbox, catppuccin, opencode) → `--color-*`, scoped in `app.scss` as `:root[data-palette][data-mode]`; `src/lib/theme.ts` owns the IDs and `applyTheme()` (called before mount in `main.ts`, on config change in `App.svelte`). A new palette needs the SCSS map, `PALETTES`, and strings/labels.
- Mixins (`_mixins.scss`): `disabled-control`, `active-tint`, `line-clamp`, `input-base`, `button-base`, `button-danger`, `icon-button-danger`, `backdrop-button`, `overlay-panel` (buttons share `button-core`). All text inputs include `input-base`; disabled labels use `disabled-control`, open/selected use `active-tint`; accent buttons use `button-base`, destructive ones `icon-button-danger`.
- Native controls are replaced, not restyled: `InputNumber` uses `appearance: textfield` plus token-colored buttons; `InputSelect` draws a `::after` chevron with `pointer-events: none`. Keep keyboard arrows and `:focus` rings.
- SVG default size comes from the global `svg` rule; larger contexts set `--icon-size`. Overlays use `backdrop-button`/`overlay-panel`; motion uses `$transition-duration`. Components `@use 'scss/variables' as *`.

## Cross-cutting invariants

- **CSP:** `vite.config.js` `csp()` injects a strict meta tag at build only. No inline `<script>`/`<style>`, no `style="..."` (Svelte's `style:` is fine — CSSOM), no external fonts/CDNs, no new origins. `img-src`/`connect-src` allow `https:` for thumbnails/API; everything else `'self'`. Dev won't catch violations — verify with `npm run build && npm run preview`.
- **Service worker:** `src/sw.js` is a second Vite entry kept at `/startpage/sw.js` (never move under `assets/`); registered behind `import.meta.env.PROD`. Output filenames are intentionally unhashed because the install precache list hardcodes them. `VERSION = VITE_GIT_COMMIT` (no fallback; CI sets it at build) and `CACHE = 'startpage-' + VERSION`; activation deletes only `CACHE_PREFIX` keys (shared origin with other GitHub Pages sites — never clear origin-wide). Precache-only: runtime/API caching is the browser HTTP cache's job, so `reload` works. The client reloads once on `controllerchange` (first install ignored).
- **Keybinds:** `isKeybindKey`/`isTypedCharacter` (`src/util/keyboard.ts`) suppress configured plain-character keys inside inputs, textareas, and contenteditable; named keys and modifier combos are never suppressed. So a plain-character `close` key won't fire from a field, and Escape is _not_ a universal fallback once `close` is remapped.
- **Inline editing:** `editGesture` (`src/lib/gestures.ts`) = right-click on desktop / long-press on touch; a plain click keeps the primary action. `inlineRename` (`src/lib/inline-rename.ts`) saves on Enter/blur, cancels on Escape. Bookmark URL edits go through `Bookmarks.replace()`.
- **Feed reader (CORS):** `feedProxyUrl` defaults to the worker; requests are `<feedProxyUrl>/feed?url=<encoded>`; an empty value means direct `fetch` (only works for CORS-enabled feeds). `startpage-api/src/feed-proxy.ts` returns raw XML, allows only XML content types, and is SSRF-hardened (blocks private hosts and every redirect target). Feed metadata persists but entries are memory-only, re-fetched per `cacheLifetimeInMinutes` (`reload` bypasses), merged across subscriptions, deduped by URL, and capped by `readerLimit`. Summaries are text-only and off by default (`feedShowSummary`) — never switch to `{@html}` without a sanitizer.
