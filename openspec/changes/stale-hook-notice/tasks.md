# Tasks

TDD: the failing test first in each group. Developers run only the touched spec files (`bun test <files>`, targeted e2e headless) and `bun run lint` (zero warnings); QA runs the full suite once at the end. Never `HEADED`; never use, stop or reuse ports 4173, 4180, 4181, 5173, 4190, 4191. No new dependency, permission or manifest change; the pre-hook is not touched; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. Commit each finished task.

## 1. Measure

- [x] 1.1 Design D1 (a), (b), (c); record in design Results and choose the hashed file set before any product edit.

## 2. Stamp

- [x] 2.1 Design D2 in `vite.config.mjs` and a `declare const __HOOK_BUILD__: string` for TypeScript and the unit tests (a fixed value in the test preload).
- [x] 2.2 Design D3; grep every `__au_devtools_installed__` reader in `src/` and `e2e/` and keep it truthy; the hook install unit tests stay green.

## 3. Notice

- [x] 3.1 Failing unit tests "Older inspector notice" (snapshot `hookBuild: true` or another stamp, app detected: the line and button show; Reload page calls the reload once), "Same build, no notice", "No notice while not detected".
- [x] 3.2 Design D4 and D5; 3.1 passes.
- [x] 3.3 E2e `stale-hook-devtools.spec.ts` on the v2 fixture: set `__au_devtools_installed__` to another string before DevTools opens (the hook is then not reinstalled), open the panel: the notice shows; Reload page reloads, the notice goes. A fresh page shows no notice on both fixtures.

## 4. Docs and check

- [x] 4.1 User guide troubleshooting and the Antora troubleshooting or getting-started page: one line on the notice.
- [ ] 4.2 Design Results: `build/hook.js` and pre-hook bytes, `HOOK_MEASURE` A/B against `e8fb83b0`; `bun x openspec validate stale-hook-notice --strict`. (sizes and validate done; HOOK_MEASURE A/B left to QA)
