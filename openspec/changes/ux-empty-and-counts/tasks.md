# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). 0 hook bytes. No dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. TDD. The UX expert reviews each changed UI before its commit. Commit each finished task (one tab or one rule per commit).

## 1. Verify

- [ ] 1.1 Design "Verify first" 1-3; outcome in the first commit body.

## 2. Specs

- [ ] 2.1 Add MODIFIED deltas to this change for the requirements whose text or scenarios quote the old forms: `services-tab` "Used by"; `overview-tab` "Facts per app" and "Page status in the overview"; `store-tab` "Action payload under Changes"; `memory-tab` "First snapshot summary"; `leak-check` "Leak line without removal time" and "Aurelia 1 weak tracking"; `component-inspector` "Answered-by line on injected rows" and "Unused registration flag and row title"; the Profiler row-name requirement in `profiler-tab-ui` (find it by "updates ("). `openspec validate ux-empty-and-counts --strict`.

## 3. Build (unit first, then code, per bullet)

- [ ] 3.1 Rule 1.1: Services Used by (with the title text), Resources Used in, Inspector Updates ("off" / count), Goes to hidden when empty, Overview "No router, no store" removed and This page only with items, Store payload without a label-equal `type` and hidden when empty.
- [ ] 3.2 Rule 1.2: Profiler row name, binding line and activity summary; Memory Most used and leak lines (name only for 1); Inspector DI narrow form hidden (D4); Store pin glyph (D5).
- [ ] 3.3 Rule 1.3 rows: Repeat context count equals the shown rows.
- [ ] 3.4 e2e (written, not run): update every spec that reads an old text (grep list from 1.1).
- [ ] 3.5 Docs: `docs/user-guide.md` and the Antora pages that quote the changed texts.

## 4. QA

- [ ] 4.1 QA: unit, lint, build; full Playwright suite; screenshots that show the changed sections regenerated in the one docs run.
