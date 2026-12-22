# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). Hook budget for this change about +150 bytes, numbers in the commit body. No dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. TDD. The UX expert reviews each changed UI before its commit. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-4; outcome in the first commit body.

## 2. Build (unit first, then code)

- [x] 2.1 D1 `route` on navigation errors, v2 and v1 (unit: a failed lazy import during navigation to `/users/1` records `route: '/users/1'`).
- [x] 2.2 D2 Timeline and Overview words (unit).
- [x] 2.3 D3 opt-in measurement spec (and the v1 fixture's `delayStart` if Verify first 1 says so; rebuild the fixture is QA's step before e2e).
- [x] 2.4 D4 Troubleshooting note in the user guide and `troubleshooting.adoc`.

## 3. QA

- [x] 3.1 QA: unit, lint, build; error e2e on both fixtures; `RELIABILITY_MEASURE=1` once on both fixtures with the numbers recorded here and in the QA report; anything over a bar named as round 86 item 0; bytes. Round 85 QA 2026-12-22: passed; error e2e on both fixtures; RELIABILITY_MEASURE=1 (5 idle minutes): Aurelia 2 detection 1572 ms (bar 1000, over: round 86 item 0), panel 0.3, pane 1.6, hook 0.1 ms per minute, heap growth 0 MB; Aurelia 1 detection 83 ms, panel 1.2, pane 5.5, hook 0.8 ms per minute, heap growth 0 MB.
