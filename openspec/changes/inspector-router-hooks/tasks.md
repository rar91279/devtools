# Tasks

TDD: write the failing test first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181. Aurelia 1 e2e three times. Never assert DOM elements with `toBe`/`toEqual`. `dist/build/prehook.js` stays byte-identical (3753 bytes).

## 1. Hook

- [ ] 1.1 Failing units first (D1): v2 `loading` listed after the lifecycle hooks with `router: true`, unimplemented router hooks not listed, v1 `activate` listed; `lifecycleHookSource` for v1 `activate`.
- [ ] 1.2 Implement D1 in `component-extras.ts`, `lifecycle.ts` and `types.ts`.

## 2. Inspector

- [ ] 2.1 Failing unit first (D2): `hookRows` order and `router` flag; the "(router)" text in the row and in its accessible name; header count.
- [ ] 2.2 Implement D2 in `inspector-view.ts|html` (plain CSS with tokens if a style is needed, in the shared styles).

## 3. E2E

- [ ] 3.1 v2 fixture `user-detail`: router hook row with "(router)", Open in Sources opens it; Aurelia 1 `user-detail`: `activate (router)`, three times.
- [ ] 3.2 `inspector-devtools`, `open-in-editor-devtools` hook rows and `aurelia1-devtools` stay green.

## 4. Close

- [ ] 4.1 User guide and Antora page: the Internals › Lifecycle hooks row mentions router hooks.
- [ ] 4.2 Sync spec `component-inspector`; `openspec validate inspector-router-hooks --strict`.
- [ ] 4.3 Senior Engineer code-quality review; fix should-fix findings.
- [ ] 4.4 `bun run build` so `dist/` is current.
