# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). 0 hook bytes. No dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. TDD. The UX expert reviews each changed UI before its commit. Renaming a shown word: grep the old text's shape in `e2e/` and `e2e/docs/` in the same commit. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-3; outcome in the first commit body.

## 2. Build (unit first, then code)

- [x] 2.1 D1, D2 `has:warnings`, one hint list, the Q7 no-match line (2.12).
- [x] 2.2 D3 no Expand toggle while `sort:updates` (3.2).
- [x] 2.3 D4 breadcrumb without the selected component (3.4).
- [x] 2.4 D5 "as <name>" (3.5); star keys unchanged.
- [x] 2.5 e2e selectors and texts updated (written, not run); `docs/user-guide.md` and the Antora Components page (qualifier list, breadcrumb).

## 3. QA

- [x] 3.1 QA: unit, lint, build; Components, panel and highlight e2e on both fixtures; Components screenshots in the one docs run.
