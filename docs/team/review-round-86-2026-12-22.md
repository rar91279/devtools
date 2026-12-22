# Review round 86 (2026-12-22)

Collected by the Project Owner with the Architect and the UX expert at the start of round 86. HEAD `9cb18d86`. Inputs:

- a headed e2e run in a visible Chrome window
- the UX review, read-only
- the DevEx review, read-only
- the round 85 QA result
- CI, read-only

Duplicates are merged. Each finding names its sources: H is the headed run, U the UX review, D the DevEx review.

Bytes at HEAD, built with `dist/` current:

| File | Size | Bar |
|---|---|---|
| `build/hook.js` | 259,145 | 260,000 (855 left) |
| `hook-plugins.js` | 16,707 | 20,000 |
| pre-hook | 3,714 | 4,096 |

Pick legend:
- **86/0** to **86/5**: built in round 86, in that item.
- **defer**: kept for a later round.
- **drop**: not built.

## Headed e2e run (real Chrome window)

Totals for the full suite, headed: 1,003 tests in 34.9 min. 958 passed, 4 failed, 0 flaky, 41 skipped. There are no retries locally.

The 4 failures were each run 3 more times:

| Test | Headed | Headless |
|---|---|---|
| agent-tools:229 (Aurelia 1) | 6 of 6 passed | passed |
| profiler:380 | 3 of 3 failed | passed |
| resources-devtools:163 | 3 of 3 failed | failed |
| sources-pane-devtools:181 | 3 of 3 failed | failed |

The 46 CI-flaky tests were run headed with `--repeat-each=3`: 138 of 138 passed. Run once headless, 46 of 46 passed. None of them reproduce locally. They fail only on the slower CI runner.

CI, newest completed E2E runs:

| Run | Commit | Passed | Failed | Flaky | Time |
|---|---|---|---|---|---|
| 50938195574 (main) | d1eff187, fonts only | 936 | 7 | 19 | 45.0 min |
| 50938195508 (feat) | d1eff187, fonts only | 940 | 8 | 14 | 44.7 min |
| 50937955476, 50937954785 | 32af5f50 | – | 2 (D1) | 3-4 | 31-35 min |

d1eff187 changed nothing under src, e2e or tests. The same code went from 2 to 8 failures when the runner was 10 minutes slower, so the flakiness comes from runner speed, not from the code.

### Flaky and failing tests

| Test | Headed | Headless | CI | Cause | Pick |
|---|---|---|---|---|---|
| resources-devtools:163 (Aurelia 2) | fail | fail | fail, every run | D1, owner walk stops at au-viewport | 86/1 |
| sources-pane-devtools:181 (Aurelia 2) | fail | fail | fail, every run | D1 | 86/1 |
| profiler:380 | fail 4/4 | pass | pass | classic scrollbars in a visible window; the first ArrowDown jumps from the measured size to the stored size (+7 px) | 86/0 product |
| agent-tools:229 | 1 fail, then 6/6 | pass | flaky (Aurelia 2) | the panel learns of an agent stop only from a read after a 2 s quiet window; a read sent before the stop answers with the old state | 86/0 product |
| timeline-export:48 | pass | pass | fail and flaky | install race: Record is clicked before hook.js has installed, and the call answers "hook not available" | 86/0 |
| messaging-owner-and-causes:69 | pass | pass | fail | install race; `configureTimeline is not a function` | 86/0 |
| reload-and-record:57, :91, :119, :154 | pass | pass | fail or flaky | install race | 86/0 |
| store-devtools:49 | pass | pass | fail | the increment click comes before the store attaches, so it is listed as "@attached" | 86/0 |
| two-apps:81 (both fixtures) | pass | pass | fail and flaky | Services stays empty: install race plus a `pollPending` flag that sticks when an eval never calls back | 86/0 |
| services-edit:54, :70, :84, :96 | pass | pass | flaky | same as two-apps | 86/0 |
| messaging:83, :144, :155, :173 | pass | pass | flaky | real key presses are lost to DevTools focus | 86/0 |
| messaging:224 | pass | pass | flaky | clicks come before message-log recording starts | 86/0 |
| child-event-aggregators:50 | pass | pass | flaky, also after 93d37f01 | the cached `childAggregators` list plus a sticky miss | 86/0 product |
| sources-pane:146 | pass | pass | fail and flaky | the pane is shown after the pause; its first read races start-up and is not repeated | 86/0 product |
| open-in-editor:194 | pass | pass | flaky | the stub editor answer arrives after the source map was read, past the 5 s limit | 86/0 (cause first, no bare timeout raise) |
| site-access:91, :107 | pass | pass | flaky | the editor URL arrives late; the source map comes from a host outside host_permissions | 86/0 (cause first) |
| update-causes:116 | pass | pass | flaky | the Caused by click races the list refresh | 86/0 |
| performance-track:150 | not rerun | not rerun | flaky | a single read right after the second install | 86/0 |
| toolbar-consistency:106 | pass | pass | flaky | the toolbar is read before it renders | 86/0 |
| class-name-search:19 | pass | pass | flaky | install race | 86/0 |
| failed-activation-row:16 | pass | pass | flaky | install race | 86/0 |
| date-edit:119, dev-deps-area:59, router:174 | pass | pass | flaky in round 85 only | not seen in the 4 newest runs | 86/0 watch: QA reads the next CI run |

Unit test on main 32af5f50: "installs the v1 router patch when an Aurelia 1 app composes after the track was turned on". Probably a cascade from the leak test that 9cb18d86 fixed. Pick: 86/0 watch (QA checks it in the next CI run).

Nit, H12: a store dispatch made before the hook attaches is listed as "@attached", with no hint. That is acceptable behaviour. Pick: **drop**, because nothing is wrong.

## UX findings

| # | Severity | Finding | Pick |
|---|---|---|---|
| U1 | defect | On Aurelia 1 the Not observed advice says "@watch it", and Aurelia 1 has no `@watch` | 86/2 |
| U2 | high | Getter rows get the Not observed mark with advice that does not apply to them ("make it @observable") | 86/2: no `none` mark on getter rows; Dirty-checked stays |
| U3 | high, noise | The mark lands on injected services, `ref` targets, functions and plain code state (ea, container, noteEl, bigList) | 86/2; ASK USER 1, the default hides them |
| U4 | clarity | The guide says every dotted name is one "the view will not follow", but dirty-checked getters do update the view | 86/2 (docs) |
| U5 | defect, a11y | Getter-only Computed rows give screen readers no mark description | 86/2 |
| U6 | clarity | Reactivity lists a fromView binding under "Goes to" and marks the property Not observed | 86/3 |
| U7 | consistency | Converter calls show "×N" and "from view" (rules 1.2 and 1.13) | 86/4 |
| U8 | consistency | Resources says "Calls while recording", the Sources pane says "Called by" | 86/4 |
| U9 | nit | A caller row without a component starts with "· " | 86/4 |
| U10 | discoverability | Nothing tells the user that recording the Timeline fills in converter callers | 86/4 (title only) |
| U11 | ux, a11y | The own-binding mark uses the selection fill and is not announced | 86/3 |
| U12 | docs | Router History says "page load", while the Timeline says "Page loaded at" | 86/4, router word only; QA re-shoots the four timeline shots. `timeline.adoc` is the user's work: noted for the user, not edited |
| U13 | nit, a11y | The Not observed reason is hover-only for sighted keyboard users | **drop**: the suggested fix needs a context menu, which the user ruled out |
| U14 | devex | design-constraints.md still lists a theme override, and line 24 contradicts line 141 | 86/5 |

## DevEx findings

| # | Severity | Finding | Pick |
|---|---|---|---|
| D-1 / H2 / H11 | flaky | Specs call hook methods before the full hook is installed; there is no single "panel ready" wait | 86/0 |
| D-2 | flaky, devex | About 96 `waitForTimeout` calls; there is no way to reproduce a slow runner | 86/0 adds the `SLOW=<rate>` switch and condition waits in the CI-flaky specs; the other `waitForTimeout` calls are **deferred** |
| D-3 | devex | Real-DevTools failures leave no picture of the panel | 86/0 |
| D-4 | devex | CI keeps no report, and nothing for flaky-but-green runs | 86/0 |
| D-5 / H10 | devex | E2E runs twice per push, also on docs-only pushes; no cancel; no timeout | 86/0 adds `paths-ignore`, `concurrency` and `timeout-minutes`. Sharding is **deferred** (first see how the runs behave without the duplicates) |
| D-6 | defect, devex | The `test:e2e:headed` and `test:e2e:debug` scripts never show a browser | 86/5 |
| D-7 | devex | `e2e:soak` uses a file path, which gives "No tests found" on Windows | 86/5 |
| D-8 | devex | About 30 opt-in measure switches are not documented | 86/5 (`e2e/README.md`) |
| D-9 | devex | The build does not print byte headroom; watch builds skip the bar | 86/5 |
| D-10 | devex | AGENTS.md is stale | 86/5 |
| D-11 | nit | The unit workflow uploads a coverage folder that never exists | 86/5 |
| D-12 | nit | `bun run reload` is macOS-only and needs a third-party extension | 86/5 (documented as such) |
| D-13 | devex | No .gitattributes, so this checkout has CRLF files | **defer**, ASK USER 2: adding it changes 266 checked-out files on the next checkout, the user's work in progress included |
| D-14 | devex | The README contributing section is thin | 86/5 |
| D-15 | ux, docs | The guide's agent set-up mixes Chrome and MCP flags, and misses the Chrome 136+ `--user-data-dir` rule | 86/5 |
| D-16 | ux, agents | `status` is undocumented; an unknown action silently answers with status; the iframe error is misleading | 86/5 (at most +60 hook bytes) |
| D-17 | ux | The "Production build?" hint gives no action | 86/5 (Troubleshooting only; the notice text stays short) |
| D-18 | nit | The orchestrator context names a prehook bar of 3,840 and port 4173; CLAUDE.md omits hook-plugins.js | **drop** for agents: the orchestrator context and CLAUDE.md belong to the user. The real values are a 4,096-byte bar and port 4192 |
| D-19 | devex | Two bench specs with 120 s timeouts run in every `bun test` | 86/5 (`BENCH=1`) |

## Previous round (85) carry-over

| Item | State at HEAD | Pick |
|---|---|---|
| D1: Aurelia 2 converter callers under au-viewport | open. `timeline.ts:247` builds its owner index from `bindingControllers()` only. `binding-owners.ts:34` already finds a later binding's owner by the root controller's constructor | 86/1 |
| Aurelia 2 late-start detection, 1,572 ms (bar 1,000) | open. The panel polls detection every 2 s (`devtools-shell.ts:54`, `DETECTION_POLL_MS`), and the `app-started` event only refreshes plugins | 86/1 |
| Ponytail 3: the v1 owner index is rebuilt on every tree change while recording | open, nice to have | 86/1 |
| Ponytail 2: the v1Owners Map | fixed in ac14edd0 | done |
| CI-flaky hook-leaks unit test | fixed in 9cb18d86 | done; QA watches CI |
| Archive round 85 | six changes are fully ticked, and their deltas are already in the main specs | archived in the planning commit; converter-callers waits for D1 |
