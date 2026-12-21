# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). 0 hook bytes. No dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. TDD. The UX expert reviews each changed UI before its commit. Renaming a shown word: grep the old word in `e2e/` and `e2e/docs/` in the same commit. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-3; outcome in the first commit body.

## 2. Specs

- [x] 2.1 Add MODIFIED deltas for the requirements that conflict (`component-inspector` line "listener rows SHALL read "event""; `component-tree-ui` Star toggle titles; any binding detail requirement naming Type, Mode and Bound). `openspec validate inspector-small-findings --strict`.

## 3. Build (unit first, then code)

- [x] 3.1 D1 built-in template controller Properties start closed (2.7).
- [x] 3.2 D2 no mode label on listener rows (3.7); D3 binding detail without repeats (3.8).
- [x] 3.3 D4 container hierarchy names the component (3.14); D5 Star title (3.15).
- [x] 3.4 e2e texts updated (written, not run); `docs/user-guide.md` and Antora inspector page lines.

## 4. QA

- [x] 4.1 QA: unit, lint, build; inspector e2e on both fixtures in the panel, the Elements pane and the Sources pane.
