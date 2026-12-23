## Context

HEAD `68446a5e`, Bun 1.4.2 here and on CI. No contract or type change. The logs of both unit runs list seven failures each, not one.

## Causes, unit (proven by the planner)

**U1 `hook-app-events.spec.ts` breaks `hook-instance-registry.spec.ts`.** "installs no Aurelia 1 start-up trap without the profile flag" arms `{ layers: ['lifecycle'] }`, so its hook starts the Timeline and the message log and nothing stops them. On the next `aurelia-composed` that old hook patches the event aggregator first, and the new hook's Router track gets nothing (`Received: []`). Shown by: the first 22 files in CI order fail locally; that single test plus the target test fails; stopping both recordings in its `finally` makes the pair pass.

**U2 `hook-overlay.spec.ts` breaks `hook-leaks.spec.ts`.** `spyOn(document, 'addEventListener')` (line 517) followed by `mock.restore()` leaves an own `addEventListener` on `document`. The leak check wraps the owner of the method, so it wraps `document` instead of `EventTarget.prototype`, the first test fails before its cancel, and the other five fail after it. Shown by: a three-line spec with only that spy gives the six failures; deleting the own property afterwards gives none.

Reproduce: `bun test ./tests/hook-app-events.spec.ts ./tests/hook-instance-registry.spec.ts` and `bun test ./tests/hook-overlay.spec.ts ./tests/hook-leaks.spec.ts` (explicit paths run in the given order).

## Causes, e2e (run 51288474099)

**E1 `agent-tools-devtools.spec.ts:113`, Aurelia 2: proven.** `expect.poll` does not retry when its callback throws: `invokePollMatcher` in Playwright 1.62.1 awaits the callback outside its `try`. `runTool` throws "reading 'tools'" until the full hook answers `devtoolstooldiscovery`, so the first read decides. The CI message has no "Timeout" line, which fits. This also explains the round 91 row for `:155`, which read it as ten seconds without an answer.

**E2 `exclude-rules-devtools.spec.ts:47`, Aurelia 1: found by reading the code.** After `page.reload()` the panel resumes recording by itself (`timeline-tab.ts` `resumeRecording`). The spec's `record()` reads "not recording" from the new hook, clicks the button, and the panel, which still has `recording = true`, stops the recording. Then the poll waits for `true` for 5 s.

**E3 `open-template-devtools.spec.ts:81`: likely (refuted, see Results).** `beforeAll` waits until the Vite dev server answers the HTML. On CI there is no `node_modules/.vite` cache, so the first page load optimises the dependencies and `user-card` was not there after 5 s. The retry had the cache.

## Verify first

1. U1, U2: run the two pairs above; they fail before and pass after.
2. The whole suite in CI order: take the order from the log of run 51288474202 (`gh run view ... --log`, lines `##[group]tests/...`) and pass the paths to `bun test`.
3. E3: start the fixture's dev server on a free port with `--force` and time the module graph with plain requests. Do not touch the user's servers.

## Decisions

**D1** U1: stop the Timeline (`configureTimeline({ recording: false })`) and the message log (`configureMessageLog({ recording: false })`) in the test's `finally`. Check the other tests that arm `RECORD_ON_START_KEY` with `layers`.

**D2** U2: do not spy on `document` in a way that leaves an own property: delete it in `afterEach` when the test added it. Check the other `spyOn(document, ...)` call (`hook-computed-setters.spec.ts:277`).

**D3** E1: call the existing `waitForHook(app)` after `showPanel` in every test of the file before the first `runTool`.

**D4** E2: after the reload, wait until the hook records again; do not click Record.

**D5** E3: if step 3 confirms it, `beforeAll` loads the page's module graph (or the page once) before the test starts. If not, add a backlog row with the CI message.

## Risks

Other order pairs may exist. The CI-order run in step 2 covers the one order that failed; add one reversed run.

## Results (2026-12-23)

- U1 and U2: both pairs failed before (1 and 6 failures) and pass after.
- **U3, a third leak, found by the reversed run:** `contentscript.spec.ts` left the content script's listener on the `chrome.runtime.onMessage` mock, so `contentscript-events.spec.ts` saw the relay twice. It now resets the mock in `afterAll`.
- Full unit suite, 179 files, in default, CI and reversed order and two random file orders: 4,730 pass, 3 skip, 0 fail each.
- D2: the `document.querySelectorAll` spy in `hook-computed-setters.spec.ts` got the same cleanup.
- **E3: the slow start is refuted, the cause is not known, the spec is unchanged (D5, backlog row).** The CI report of the failed attempt shows a page load of 403 ms and a DevTools screenshot with an empty `<app>` and 6 console errors: the app never started, so a longer wait would not have helped. Local cold cache, headless Chrome: 4 loads showed the card in about 0.6 s, 6 loads with the CPU throttled 8 times in about 2.1 s; one more under full CPU load took 5.3 s and still started. No failed module request in any of them.
