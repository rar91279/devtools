# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). 0 hook bytes. No dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. TDD. The UX expert reviews each changed UI before its commit. Renaming a shown word: grep the old word in `e2e/` and `e2e/docs/` in the same commit. Commit each finished task.

## 1. Verify

- [ ] 1.1 Design "Verify first" 1-3; outcome in the first commit body.

## 2. Specs

- [ ] 2.1 Add MODIFIED deltas for the requirements that conflict (`panel-router-tab` line about the header labels "URL" and "Title", and any History selection requirement). `openspec validate router-history-and-header --strict`.

## 3. Build (unit first, then code)

- [ ] 3.1 D1 older History item shows its route (2.3).
- [ ] 3.2 D2 path button in the Navigate row, URL and title in its title (3.49).
- [ ] 3.3 e2e selectors updated (written, not run); `docs/user-guide.md` and Antora Router page lines.

## 4. QA

- [ ] 4.1 QA: unit, lint, build; Router e2e on both fixtures; screenshots in the one docs run (`router-*.png`).
