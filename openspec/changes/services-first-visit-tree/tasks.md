# Tasks

TDD: the failing test first in each group. Developers run only the touched spec files (`bun test <files>`, targeted e2e headless) and `bun run lint` (zero warnings); QA runs the full suite once at the end. Never `HEADED`; never use, stop or reuse ports 4173, 4180, 4181, 5173, 4190, 4191. No new dependency, permission or manifest change; the pre-hook is not touched; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. Commit each finished task.

## 1. Measure

- [x] 1.1 Design D1: `e2e/tests/services-first-visit-devtools.spec.ts` with scenarios (a), (b), (c), looped with `SERVICES_LOOP`; record miss rates and the state of every miss in design Results.
- [x] 1.2 From 1.1, write the cause and the D2 branch into Results before any product edit.

## 2. Fix

- [x] 2.1 Failing unit test "Poll reads containers only while empty" (fake host and timers: after an empty first answer the next poll calls `listContainers` again; once filled, polls call only `listRegistrations`); "Hidden tab is idle" stays green.
- [x] 2.2 Design D2 empty-list branch in `poll`; 2.1 passes.
- [x] 2.3 Only if 1.2 found the J cause: its failing unit test first (for a stale reply: "Older container answer ignored"), then the fix in the one place 1.2 names. Otherwise skip and say so in Results. Skipped: J did not reproduce (design Results).

## 3. Check and docs

- [ ] 3.1 The 1.1 loop again after the fix (same run counts); the e2e "Container tree on the first visit" scenarios pass on both fixtures; record in Results.
- [ ] 3.2 Backlog round 56 line for J/D1 (fixed, or still a watch with the counts); `bun x openspec validate services-first-visit-tree --strict`.
