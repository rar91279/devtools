# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`. They write or update e2e specs but never run Playwright. Built after `round-86-followups` (F3 first).

## 1. Verify

- [x] 1.1 Design "Verify first" 1-4, causes written into design.md.

## 2. Build

- [x] 2.1 router:174 fix at its cause.
- [x] 2.2 router:159 fix at its cause (product fix with a unit test if the Router tab never reads again).
- [x] 2.3 services-first-visit Aurelia 1 scenario c fix at its cause, or the QA recording list if none is found.

## 3. QA

- [x] 3.1 QA: router-devtools and services-first-visit-devtools on both fixtures, headless x3, `HEADED=1` once and `SLOW=4 --repeat-each=3`. When this passes together with `round-86-followups` 3.1, also tick 3.1 of `e2e-flaky-causes` (router under SLOW), apart from its CI part, which stays open until the branch is pushed by the user. Round 87 QA 2026-12-22: passed. router-devtools and services-first-visit-devtools on both fixtures: headless x3 48 of 48, HEADED=1 once and SLOW=4 once (in the 362-test set, all passed), SLOW=4 --repeat-each=3 48 of 48; router:159, :174, :185 and Aurelia 1 scenario c did not fail.
