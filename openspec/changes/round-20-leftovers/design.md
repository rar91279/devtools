# Design

## Context

Checked at `94a11f6` (round 20 built and QA-verified, not archived).

- Router tab test 15 (`e2e/tests/router-tab.spec.ts:321`) opens the bridged panel on `/users/1` with the Router tab, waits for `old-users` to carry "redirects to users/1", clicks `users/:id` and reads the Config and Hooks regions, then clicks `old-users` and checks the disabled Open in Sources. Every step uses the 5 s expect default; the 30 s test timeout means several waits ran long or one locator never resolved. The QA run had no trace of the failure. Test 10 failed in the same run for a bridge race that `6c36d8c` fixed (early hook batches held until the panel is wired); test 15 may have hit the same race before that fix or a different one.
- Unit noise: the full `bun test` prints `ECONNREFUSED 127.0.0.1:80` / `ETIMEDOUT ::1:80` traces. Their stack ends in happy-dom `BrowserWindow.js:1981` (a window `setTimeout` callback) called from `tests/devtools-panel.spec.ts:708`, `jest.advanceTimersByTime(30000)`. Some earlier code left a happy-dom timer that starts a request against the registered page URL `http://localhost/` (`tests/dom.ts`, port 80); fake timers fire it. The two files QA named are where bun printed the trace, not the source.
- `round-19-leftovers/tasks.md` 6.4 is `[ ]`; the round 20 workflow ran and approved the review (QA open 3).
- Messaging: `messaging-tab.ts` sets `unsupportedByHook` only when `getMessagingSnapshot` answers `{ error: 'unsupported' }`; `grep -rn "'unsupported'" src/hook src/sidebar` finds it only in `getPendingActivation` (`install.ts`) and `leaks.ts`. The hook is built and injected with the panel (R20-3), so no older hook exists. Spec `messaging-tab` "Aurelia 1" still describes the notice; `tests/messaging-tab.spec.ts:311` asserts its absence on v1.
- Popups: `src/popups/enabled-v2.html` heading "Aurelia 2 detected on this page.", text "Open DevTools and look for the Aurelia tab under the Elements tab side pane."; `enabled-v1.html` heading "Aurelia 1 is detected on this page.", text "Open DevTools and use the Aurelia panel, or the Aurelia pane in the Elements sidebar.". Both lines use `white-space: nowrap`. Tests: `tests/background.spec.ts` ("Aurelia panel", "Elements" in v1), `e2e/tests/popup.spec.ts` (v2 heading, "DevTools", no "reload"), `e2e/tests/aurelia1-hook.spec.ts` (v1 heading "Aurelia 1 is detected on this page.", "Aurelia panel").

## Decisions

**D1 Router test 15: reproduce, then fix where the cause is.** Run `bun x playwright test --config=e2e/playwright.config.ts e2e/tests/router-tab.spec.ts -g "15:" --repeat-each=10 --workers=4 --trace=retain-on-failure` three times, and once the whole `router-tab.spec.ts` with `--repeat-each=3 --workers=4`. On a failure read the trace for the step that waited. Then:
- (a) The panel shows a wrong or missing state (for example the detail of `users/:id` never renders, or the tree misses the redirect label after a late snapshot): a product fault users also meet; unit test first in `tests/router-tab.spec.ts`, then the fix.
- (b) The test races the page or the bridge (clicks before the tree is wired, reads a region before its section opens): fix the test with a state wait on what the user sees, never a fixed sleep and never a retry annotation.
- Not reproduced in the four runs: no change; `backlog.md` "round-22 candidates" records the runs and the step list, marked watch.

**D2 Unit tests open no connection.** Find the timer's owner: run `bun test tests/devtools-panel.spec.ts` alone and with the files bun runs before it, and log `window.happyDOM` pending tasks or patch `fetch`/`XMLHttpRequest` in a local, uncommitted run to print the URL and the stack that started the request. Fix at the source: the spec or helper that leaves the request (a `<link>`, `<script>`, `<img>`, iframe or `fetch` against a relative URL) mocks it or awaits/cancels it in its own `afterEach`. Only if the source is happy-dom loading a resource the test does not need, `tests/dom.ts` passes the matching happy-dom settings (`disableJavaScriptFileLoading`, `disableCSSFileLoading`, `disableIframePageLoading`, `handleDisabledFileLoadingAsSuccess`) to `GlobalRegistrator.register`. Proof: the full `bun test` output contains neither `ECONNREFUSED` nor `ETIMEDOUT`, three times, and the test count is unchanged.

**D3 Bookkeeping.** Tick `round-19-leftovers` 6.4 with "(reviewed and approved in the round 20 workflow, 2026-12-07)".

**D4 Messaging notice deleted.** Delete `unsupportedByHook`, the `unsupported` getter, every `this.unsupported` guard, the `'unsupported'` case in `refresh` (`answered` becomes `!isHookCallError(result) && result.apps.length > 0`), and the notice `<div>` with its `else` (the `split-pane` loses `else`). A hook error of any kind goes to the existing `snapshotError` state with Retry. Unit first: a hook answer `{ error: 'unsupported' }` shows the error state with Retry (not a version notice), and no rendered text of the tab contains "Not supported in this version" or "supports Aurelia 2".

**D5 Popups.** `enabled-v2.html`: heading `Aurelia 2 detected on this page.`, text `Open DevTools (F12) and select the Aurelia panel. The Elements panel also has an Aurelia pane.`; `enabled-v1.html`: heading `Aurelia 1 detected on this page.`, the same text. The second line drops `white-space: nowrap` so it wraps in the popup instead of widening it. E2E first in `popup.spec.ts` (v2) and `aurelia1-hook.spec.ts` (v1) for both lines; `tests/background.spec.ts` keeps its v1 assertions (the text still has "Aurelia panel" and "Elements"). User guide Install and Antora `index.adoc` keep "Aurelia 2 detected on this page." (unchanged) and name the panel step.

## Copy

- Popup heading: `Aurelia 2 detected on this page.` / `Aurelia 1 detected on this page.`
- Popup text: `Open DevTools (F12) and select the Aurelia panel. The Elements panel also has an Aurelia pane.`
- Messaging: no new text; the notice is removed. The error state keeps its existing words.

The copy is the same as round 22 `plain-notices` D3 and D1 (delete case), so that change drops parts (a) and (c) in its task 1.1.

## Risks

- D1 (a) may touch `router-tab.ts`, which round 21 item 4 (`aurelia1-router-details`) also edits; this slot is built first, so item 4 rebases on it.
- D2 settings in `tests/dom.ts` apply to every spec; a spec that relies on happy-dom loading a file would break. The full suite shows it; prefer the source fix.
- D4 removes a safety net only for an answer this build cannot give; any other hook error still shows the error state.
