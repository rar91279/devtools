# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright (QA does, once). No new dependency, permission or manifest change; no pre-hook change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. Commit each finished task.

## 1. Verify

- [ ] 1.1 Design "Verify first" 1 and 2; outcome in Results.

## 2. Hook

- [ ] 2.1 Unit first ("Counts per component", "Cleared with the Timeline"), then D1 in `src/hook/timeline.ts`, `install.ts` and the debug host.
- [ ] 2.2 `bun run build`: `build/hook.js` bytes in Results; D4 stop line checked.

## 3. Panel

- [ ] 3.1 Unit first (the component-tree-ui scenarios), then D2 and D3 in `components-tab.ts` and the shared badge styles.
- [ ] 3.2 E2E "Warning badge in Chrome" on both fixtures (written, not run).

## 4. Docs and check

- [ ] 4.1 `docs/user-guide.md` (Components badges, Timeline warnings), Antora `components.adoc` and `timeline.adoc`; backlog parity gap 8 marked built (badge from recorded warnings; always-on capture is an ASK USER).
- [ ] 4.2 `bun run lint`, `bun x openspec validate component-warning-badges --strict`, `bun run build`.
