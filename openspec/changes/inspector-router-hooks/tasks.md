# Tasks

TDD: write the failing test first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181. Aurelia 1 e2e three times. Never assert DOM elements with `toBe`/`toEqual`. `dist/build/prehook.js` stays byte-identical (3753 bytes).

## 1. Hook

- [x] 1.1 Failing units first (D1): v2 `loading` listed after the lifecycle hooks with `router: true`, unimplemented router hooks not listed, v1 `activate` listed; `lifecycleHookSource` for v1 `activate`. In `tests/hook-lifecycle.spec.ts`; they failed before the code.
- [x] 1.2 Implement D1 in `component-extras.ts`, `lifecycle.ts` and `types.ts`. The async check is shared with the lifecycle hooks.

## 2. Inspector

- [x] 2.1 Failing unit first (D2): `hookRows` order and `router` flag; the "(router)" text in the row and in its accessible name; header count. Rendered test in `tests/inspector-view.spec.ts`. The row is a plain `div`, so the accessible name is on its Open buttons: "Open router hook loading in Sources".
- [x] 2.2 Implement D2 in `inspector-view.ts|html` (plain CSS with tokens if a style is needed, in the shared styles). `.hook-router` shares the `.hook-async` rule in `styles/inspector-internals.css`.

## 3. E2E

- [x] 3.1 v2 fixture `user-detail`: router hook row with "(router)", Open in Sources opens it; Aurelia 1 `user-detail`: `activate (router)`, three times. v2 reads `canLoad (router)`, `loading (router) async`; v1 reads `canActivate (router)`, `activate (router) async` (both return a `.then` chain). Aurelia 1 passed 3 of 3.
- [x] 3.2 `inspector-devtools`, `open-in-editor-devtools` hook rows and `aurelia1-devtools` stay green. The three spec files gave 71 passed.

## 4. Close

- [x] 4.1 User guide and Antora page: the Internals › Lifecycle hooks row mentions router hooks.
- [x] 4.2 Sync spec `component-inspector`; `openspec validate inspector-router-hooks --strict`.
- [x] 4.3 Senior Engineer code-quality review; fix should-fix findings. Own review of the diff; nothing to fix.
- [x] 4.4 `bun run build` so `dist/` is current.
