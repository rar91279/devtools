# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright (QA does, once). No new dependency, permission or manifest change; no pre-hook change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1 and 2; outcome in Results.

## 2. Hook

- [x] 2.1 Unit first ("Counts per component", "Cleared with the Timeline"), then D1 in `src/hook/timeline.ts`, `install.ts` and the debug host.
- [x] 2.2 `bun run build`: `build/hook.js` bytes in Results; D4 stop line checked.

## 3. Panel

- [x] 3.1 Unit first (the component-tree-ui scenarios), then D2 and D3 in `components-tab.ts` and the shared badge styles.
- [x] 3.2 E2E "Warning badge in Chrome" on both fixtures (written, not run).

## 4. Docs and check

- [x] 4.1 `docs/user-guide.md` (Components badges, Timeline warnings), Antora `components.adoc` and `timeline.adoc`; backlog parity gap 8 marked built (badge from recorded warnings; always-on capture is an ASK USER).
- [x] 4.2 `bun run lint`, `bun x openspec validate component-warning-badges --strict`, `bun run build`.
