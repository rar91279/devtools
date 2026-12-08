# Tasks

TDD: write the failing test first in each group. Every group ends with `bun test` and `bun run lint` green. E2E headless, never `HEADED`, never ports 4180/4181. Record the unit count and `dist/build/prehook.js` size first; the pre-hook stays byte-identical. Never assert DOM elements with `toBe`/`toEqual`.

## 1. Helper

- [ ] 1.1 Unit first (D1): nested and array-nested `token`, `Password`, `apiKey`, `api_key` values become `"[hidden]"`; other keys stay; an empty pattern hides nothing; an invalid pattern parses as `'invalid'`; output equals `JSON.stringify` with no pattern.
- [ ] 1.2 Implement `src/shared/hide-secrets.ts`.

## 2. Callers and setting

- [ ] 2.1 Unit first (D2): one test per caller (Store Export, `saveProfileFile`, inspector Export, Messaging Copy, Copy as JSON with page JSON and with a matching row name) shows `[hidden]` for a `token` key.
- [ ] 2.2 Implement D2.
- [ ] 2.3 Unit first (D3): the field shows the default; a new pattern persists and applies to the next export on both surfaces; an invalid one shows the message and keeps the last valid one; empty turns hiding off.
- [ ] 2.4 Implement D3.

## 3. Close

- [ ] 3.1 Fixture: the v2 Store state gains `auth: { token: 'fixture-token' }` (rebuild the fixture; update hints and any Store e2e that counts top-level keys).
- [ ] 3.2 E2E: Store Export downloads a file with `"token": "[hidden]"`; Copy as JSON on a component holding a `password` field copies `[hidden]`; with the field empty the token is in the file.
- [ ] 3.3 User guide and Antora page (Settings, Store Export, Profiler Save).
- [ ] 3.4 E2E: `store-devtools`, `settings`, `profiler` specs green.
- [ ] 3.5 Sync spec `devtools-settings`; `openspec validate hide-secrets-in-exports --strict`.
- [ ] 3.6 Senior Engineer code-quality review; fix should-fix findings.
- [ ] 3.7 `bun run build` so `dist/` is current.
