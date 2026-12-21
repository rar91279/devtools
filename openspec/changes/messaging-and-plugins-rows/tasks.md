# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). Hook budget: `hook.js` at most +150 for this change. No dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. TDD. The UX expert reviews each changed UI before its commit. Renaming a shown word: grep the old text's shape in `e2e/` and `e2e/docs/` in the same commit. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-4; outcome and bytes in the first commit body.

## 2. Build (unit first, then code)

- [x] 2.1 D1 Received by rows (unit), Messaging e2e and docs.
- [x] 2.2 D2-D4 Dialogs panel on both versions (hook unit), Plugins e2e and docs.
- [x] 2.3 D5 own-tab rows and the panel count (unit).
- [x] 2.4 D6 warning on an ignored registration (hook unit), `plugins.adoc` and `docs/user-guide.md` line.
- [x] 2.5 Bytes after `bun run build` recorded in the last commit body.

## 3. QA

- [x] 3.1 QA: unit, lint, build; Messaging and Plugins e2e on both fixtures; HOOK_MEASURE A/B (the hook changed); plugins-dialogs.png and messaging-detail images regenerated.
