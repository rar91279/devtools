# Tasks

Developers run only the touched spec files (`bun test <files>`) and `bun run lint` (zero warnings); QA runs the full suite once at the end. No product code, no fixture, no new dependency; `manifest.json` unchanged, `package.json` only the `typecheck` script line. Never edit or commit `e2e/fixtures/aurelia-app/package.json`. Never a git worktree. Commit each finished task.

## 1. Deprecated fixture tearDown

- [x] 1.1 Grep `tests/` for every `tearDown` shape (call, destructuring, property, callback without `(`) and record the counts in design Results.
- [x] 1.2 Replace them with `stop(true)` per design D1 (destructured `tearDown` becomes `stop`; callbacks become `() => stop(true)`); `grep -rn tearDown tests` returns nothing.
- [x] 1.3 `bun test` on the 27 touched files and `bun x tsc -p tests/tsconfig.json` pass; commit.

## 2. e2e type check

- [ ] 2.1 Add `e2e/tsconfig.json` per design D2; run `bun x tsc -p e2e --noEmit` and record the errors.
- [ ] 2.2 Fix every remaining error in the e2e code per design D3 (`e2e/compat/prepare.ts` `import.meta.dir`, `e2e/docs/playwright.config.ts` `webServer`); `bun x tsc -p e2e --noEmit` reports 0 errors.
- [ ] 2.3 Add `tsc -p e2e/tsconfig.json` to the `typecheck` script; `bun run lint` passes; one targeted e2e run of a file touched in 2.2 (or `e2e/compat` prepare) still works; commit.

## 3. Close

- [ ] 3.1 Sync the delta spec into `openspec/specs/test-type-checks/spec.md`; fill design Results (counts, lint time before and after); `openspec validate test-type-hygiene --strict`.
