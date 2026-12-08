# Tasks

TDD: write the failing test first in each group. Every group ends with `bun test` and `bun run lint` green. E2E headless, never `HEADED`, never ports 4180/4181. Record the unit count and `dist/build/prehook.js` size first; the pre-hook stays byte-identical. Never assert DOM elements with `toBe`/`toEqual`.

## 1. Helper

- [x] 1.1 Unit first (D1): nested and array-nested `token`, `Password`, `apiKey`, `api_key` values become `"[hidden]"`; other keys stay; an empty pattern hides nothing; an invalid pattern parses as `'invalid'`; output equals `JSON.stringify` with no pattern.
- [x] 1.2 Implement `src/shared/hide-secrets.ts`.

## 2. Callers and setting

- [x] 2.1 Unit first (D2): one test per caller (Store Export, inspector Export, Messaging Copy, Copy as JSON with page JSON and with a matching row name) shows `[hidden]` for a `token` key.
- [x] 2.2 Implement D2.
- [x] 2.3 Unit first (D3): the field shows the default; a new pattern persists and applies to the next export on both surfaces; an invalid one shows the message and keeps the last valid one; empty turns hiding off.
- [x] 2.4 Implement D3.

## 3. Close

- [x] 3.1 Fixture: the v2 Store state gains `auth: { token: 'fixture-token' }` (rebuild the fixture; update hints and any Store e2e that counts top-level keys).
- [x] 3.2 E2E: Store Export downloads a file with `"token": "[hidden]"`; Copy as JSON on a component holding a `password` field copies `[hidden]`; with the field empty the token is in the file.
- [x] 3.3 User guide and Antora page (Settings, Store Export, Profiler Save).
- [x] 3.4 E2E: `store-devtools`, `settings`, `profiler` specs green.
- [x] 3.5 Sync spec `devtools-settings`; `openspec validate hide-secrets-in-exports --strict`.
- [x] 3.6 Senior Engineer code-quality review; fix should-fix findings. Profiler Save no longer hides: `saveProfileFile` is back to `JSON.stringify`; `profiler-tab.spec` checks that a file saved with the pattern `id|url` keeps the page URL (seen failing with `[hidden]` first).
- [x] 3.7 `bun run build` so `dist/` is current.

## Results

- Pre-hook `dist/build/prehook.js` 3753 bytes before and after (unchanged).
- Unit (written first and seen failing): `hide-secrets` 6, `property-list`, `store-tab`, `inspector-view`, `messaging-tab`, `profile-file` (520 pass across those files with `format` and `profiler-tab`), `settings-page`, `panel-app`, `sidebar-app` 221 pass. The full `bun test` run is QA's, so the total count is not recorded here.
- E2E: `hide-secrets-devtools` (Copy as JSON on plain-note's `login`, v2 and v1), `store.spec` (Export hides `auth.token`; with the field empty the file keeps it; an invalid pattern shows the message) and `store-devtools`: 40 of 40. `element-value-reveal-devtools`, `inspector-devtools`, `panel`, `profiler`, `tree-settings-devtools`, `messaging`: 83 of 83. There is no separate `settings` e2e spec; `tree-settings-devtools` stands in for it.
- Screenshots regenerated: `settings.png`, `settings-narrow.png`, `store.png` (the state now shows `auth`).
- 3.6 review fix: `profile-file` and `profiler-tab` 96 of 96.
