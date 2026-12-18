# Tasks

Developers run only the touched spec files and `bun run lint`; QA runs the full suite once at the end. Never `HEADED`; never use, stop or reuse ports 5173, 4180, 4181, 4190, 4191. No new dependency, permission or manifest change; no pre-hook source change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. Commit each finished task.

## 1. Measure

- [ ] 1.1 Design "Measure first" 1: counts per source on both fixtures in Results.
- [ ] 1.2 Design "Measure first" 2: `HOOK_MEASURE` A/B in Results; apply the stop rule.

## 2. Hook

- [ ] 2.1 Unit first (spec scenarios "Warning inside a lifecycle hook", "Warning after an awaited hook", "Warning from a click handler", "Repeat from another component", "Excluded component"), then D1-D3 in `src/hook/timeline.ts` and `src/hook/v1-timeline.ts`; `bun test tests/hook-timeline*.spec.ts`.
- [ ] 2.2 `bun run build`: `build/hook.js` bytes in Results; the build bar holds.

## 3. Panel and e2e

- [ ] 3.1 D4: a Timeline tab unit test that a warnings row with a component shows the Component column text and the Component section; fix only if it fails.
- [ ] 3.2 E2E "Warn twice in Chrome" on both fixtures (name filters for the Timeline warnings specs).

## 4. Docs and check

- [ ] 4.1 `docs/user-guide.md` Warnings (replace "Which component caused the warning is not shown") and `docs/antora/modules/ROOT/pages/timeline.adoc`; backlog parity gap 8 row: built, badge not built and why.
- [ ] 4.2 `bun run lint`, `bun x openspec validate warning-owners --strict`, `bun run build`.
