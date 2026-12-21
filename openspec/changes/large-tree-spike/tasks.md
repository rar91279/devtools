# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). 0 hook bytes. No dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. Commit each finished task.

## 1. Measure

- [x] 1.1 `tests/hook-tree-bench.spec.ts`, skipped unless `TREE_BENCH=1`: 1,000 and 5,000 components, median of seven reads and `JSON.stringify` length; run it once and write the numbers in the commit body.
- [x] 1.2 `e2e/tests/hook-size.spec.ts` (HOOK_MEASURE): `?many=5000` tree read median, serialised length, and the Components first-rows time through real DevTools (written, not run).

## 2. Decide

- [x] 2.1 Apply D2 to the bench; write the result in `docs/team/backlog.md` "Round 79" (G7 row): "not slow" with numbers, or "slow in happy-dom, QA confirms in Chrome; D3 for the next round".

## 3. QA

- [x] 3.1 QA: HOOK_MEASURE on both fixtures; record the three numbers per fixture and the D2 verdict in the roadmap status line.
