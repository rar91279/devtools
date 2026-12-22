# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). 0 hook bytes. No dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. CI is read-only (`gh run list`, `gh run view --log-failed`; never rerun or dispatch). Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-3; outcome (run ids, failing and flaky tests) in the first commit body.

## 2. Build

- [x] 2.1 D1 stale "page load" expectations in `e2e/` and `e2e/docs/` (grep the shape).
- [x] 2.2 D2 Router history header width (unit where the CSS rule can be read; the e2e already checks header equals row).
- [x] 2.3 D3 flaky tests with a visible cause; the rest listed in the commit body.
- [x] 2.4 `router-inspection` "Route's own transition plan" (split out in the planning commit, since 6c566992 made the requirement too long for `--strict`): add the unit test for an app-wide plan in `tests/hook-router.spec.ts` if none covers it. Already covered by `falls back to the viewport default and replace, not the app-wide router transition plan`.

## 3. QA

- [x] 3.1 QA: unit, lint, build; `table-columns`, `aurelia1-devtools` and the flaky specs on both fixtures, three repeats; read the next CI run on the branch. Round 85 QA 2026-12-22: passed; aurelia1-devtools and table-columns pass on both fixtures (full suite and Aurelia 1 three times); CI run 50926160227 on 7600f860 still has child-event-aggregators:50 flaky on both fixtures, plus dev-deps-area:59, messaging:173, router:174, site-access:107 and timeline-export:48 flaky; services-edit:84 passed.
