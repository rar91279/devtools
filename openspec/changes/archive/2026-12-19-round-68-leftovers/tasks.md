# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). No hook bytes, dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1 and 2; outcome in Results.

## 2. Services

- [x] 2.1 D1: the notice placement fix; the services e2e section-indent check covers it (written, not run).
- [x] 2.2 Unit first ("Framework only"), then D2.

## 3. Switcher

- [x] 3.1 D4: the Aurelia 1 `?twoApps` e2e "Pick kept on Aurelia 1" (written, not run).

## 4. Docs

- [x] 4.1 D5: the two shots in `e2e/docs/screenshots.spec.ts` and their Antora references.
- [x] 4.2 `docs/user-guide.md` (Services counts "framework only", switcher icon below 900 px, the selection rule) and the Antora pages.

## 5. Check

- [x] 5.1 `bun run lint`, `bun x openspec validate round-68-leftovers --strict`, `bun run build`.
- [x] 5.2 QA: e2e and the screenshot run. **Closed 2026-12-24.** Done by later QA: the full browser suite ran on both fixtures in the rounds since, last in round 94.
