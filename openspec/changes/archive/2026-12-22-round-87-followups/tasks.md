# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`. They write or update e2e specs but never run Playwright. TDD: the failing unit test first. Commit each finished task; hook commit bodies give the bytes.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-4; write the results into design.md.

## 2. Build

- [x] 2.1 P3 Router: `refresh()` reports whether its answer was used; "Routes reloaded" only then (unit: overtaken read and hidden tab announce nothing; the used answer announces once).
- [x] 2.2 P4 `placeOf` fills the cached list once on a hit (message-log unit tests green; `hook.js` not larger, bytes in the commit body).
- [x] 2.3 Scripts: `bunx` to `bun x` in `package.json` and `.github/workflows/e2e-tests.yml`; `tests/devex.spec.ts` checks that no script calls `bunx`.
- [x] 2.4 Spec words: the 60 s cap is the new requirement "Page load window ends after a minute" (this change's delta, merged at archive); the 60 s unit case in `tests/hook-timeline.spec.ts` matches its scenario; no guide or Antora page other than the user's `timeline.adoc` names the window.

## 3. QA

- [x] 3.1 QA: unit, lint, build; `router-devtools` and `child-event-aggregators-devtools` / `messaging-devtools` headless, `HEADED=1` and `SLOW=4`; `bun run test:e2e:headed --list` runs on this machine and lists the suite; bytes. Round 88 QA 2026-12-22: unit, lint and build pass; router-devtools, child-event-aggregators and messaging-devtools pass headless, HEADED=1 and SLOW=4 (round 88 set: HEADED=1 555 passed, SLOW=4 552 passed with 3 test-side failures fixed in 23eb52ee, none in these specs); `bun run test:e2e:headed --list` lists 1,007 tests; hook.js 254,595.
