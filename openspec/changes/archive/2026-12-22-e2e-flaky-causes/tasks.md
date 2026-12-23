# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`. They write e2e specs but never run Playwright. 0 hook bytes. No dependency, permission or manifest change. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-3. Put the spec list and the causes in the first commit body.

## 2. Build

- [x] 2.1 E1 `openPanelReady` and `waitForHook` in `e2e/helpers/devtools-cdp.ts`. Switch timeline-export, messaging-owner-and-causes, reload-and-record, store-devtools (wait for `['@init']` first), two-apps, services-edit, class-name-search, failed-activation-row, messaging:224, aurelia1-devtools:459/577/592/605 and csp-devtools:52.
- [x] 2.2 Condition waits: update-causes:116 (the row is listed before Caused by), performance-track:150 (poll the flag), toolbar-consistency:106 (poll the toolbar). open-in-editor:194 and site-access:91/107 per Verify 3.
- [x] 2.3 E3 `realKey` focus wait and one retry; messaging-devtools:83, :144, :155 and :173 pass an effect check.
- [x] 2.4 E2 `SLOW=<rate>`.
- [x] 2.5 E4 failure attachments for real-DevTools specs.
- [x] 2.6 E5 CI workflow and reporter.

## 3. QA

- [x] 3.1 QA: the CI-flaky specs with `SLOW=4 --repeat-each=3` on both fixtures, before and after (an A/B run on the parent commit if time allows), then the full suite. Read the next CI run on the branch: duration, failed, flaky. Round 86 QA 2026-12-22: SLOW=4 repeat x3 on 22 spec files: 557 passed, 6 skipped, 13 failed; fixed test-side in 6c9a96f9 (child-event-aggregators, router:48/:174, sources-pane:158, timeline-export:48). Still open: router:185 (3 of 3 under SLOW, product: live page load titled Navigated to), router:174 (1 of 3 under SLOW), router:159 (1 of 3 under SLOW). No CI run yet: round 86 is not pushed. Round 87 planning: carried to `slow-runner-flakes`; round 87 QA ticks this task when that change's 3.1 passes. Round 87 QA 2026-12-22: ticked apart from the CI part: the 22 flaky files of round 86 pass headless, HEADED=1 and SLOW=4 (362-test set, 0 failed); full suite 963 passed, 41 skipped, 0 failed. The CI read stays open until the user pushes.
- [x] 3.2 Read the next CI run on the branch (duration, failed, flaky) once the user pushes. Left open on purpose: archived in round 88 planning with this task open; named in the round 88 manual checklist. CI 2026-12-22 on 0ecfd033: main 975 passed, 0 flaky, 36.1 min; old branch 971 passed, 4 flaky (agent-tools-devtools:155, aurelia1-devtools:675, performance-track-devtools:102, table-columns-devtools:152), handled in round 91 `e2e-ci-flakes`.
