## Why

Round 20 QA passed (2684 unit x3, lint clean, Playwright 536/536 on the second full run, Aurelia 1 specs x3 123/123, screenshots 18/18, pre-hook 3753 bytes, no behaviour change). It left one flaky e2e, noisy unit output and one unticked task. The roadmap's "if room" list adds two stale texts users read first:

- Router tab test 15 "the redirect route, Config and Hooks of users/:id" (`e2e/tests/router-tab.spec.ts`) hit the 30 s timeout once in the first full run and passed four later runs; cause unknown (QA open 1). Round 22 QA and the RC1 run need a full suite that passes without reruns.
- `bun test` prints `connect ECONNREFUSED 127.0.0.1:80` and `ETIMEDOUT ::1:80` stack traces under `tests/download.spec.ts` and `tests/editor-link.spec.ts` (QA open 4). The tests pass, but the traces bury real failures in the output, and a unit test that opens a network connection depends on what listens on port 80 of the machine. Measured at `94a11f6`: the traces come from a happy-dom timer fired by `jest.advanceTimersByTime(30000)` in `tests/devtools-panel.spec.ts:708` ("polls for at most 10 s and then checks anyway"); the file name above each trace is only where bun was when the socket failed.
- `round-19-leftovers` task 6.4 (Senior Engineer review) is unticked although the review ran and approved in the round 20 workflow (QA open 3). Bookkeeping; round 22 `openspec-closeout` would otherwise count it as open work.
- If room (roadmap round 21 item 6): the Messaging tab's notice "Not supported in this version" / "The Messaging tab supports Aurelia 2." is wrong (Messaging works on Aurelia 1 since round 13) and uses words design-constraints §10 forbids. At `94a11f6` no hook method of this build answers the messaging snapshot with `{ error: 'unsupported' }` (only `getPendingActivation` and the leak check do), and the panel and the hook ship together, so the notice can never show: dead code with wrong words.
- If room: the Aurelia 2 popup says "Open DevTools and look for the Aurelia tab under the Elements tab side pane.", which is not where the panel is; the Aurelia 1 popup words the same thing differently ("Aurelia 1 is detected on this page.").

Roadmap feature id: `round-20-leftovers` (roadmap "Next: round 21", item 6, built first).
Dependencies: round 20 (all six changes built and QA-verified); round 22 `plain-notices` parts (a) Messaging and (c) popups use the same copy and are dropped there by its task 1.1.

Left out of this change:
- QA open 2, the Aurelia 1 leak check flake (~2% of runs, GC timing): a reliable full collection needs `chrome.debugger`, which we do not request; round 20 measured four remedies without success. Round 22 item 2 `leak-check-recheck` owns it.
- QA open 5, round 20 changes not archived: a process step; round 22 item 10 `openspec-closeout` archives rounds 20 and 21 together.
- The Memory screenshots showing 2 more bindings and 1 more DOM node than the committed images: fixture drift from before round 20, numbers only, no wrong text or UI; the round 22 docs items regenerate every screenshot on the final UI.
- `backlog.md` "round-22 candidates" 1 ("Has slots" label) and 2 (live Subscribers counts): user findings, not round 20 QA results; round 22 item 1 takes them.
- The router-direct notice (round 22 `plain-notices` part b): not on the slot's "if room" list; it stays with its other `plain-notices` parts.

## What Changes

- Router tab test 15 timeout reproduced under load and fixed where the cause is: in the panel when it misses an update users would also miss, in the test when it races. If it does not reproduce, no product change and `backlog.md` records the runs.
- Unit tests open no network connection: the request behind the port 80 traces is found and stopped at its source; `bun test` output has no `ECONNREFUSED` or `ETIMEDOUT`.
- `round-19-leftovers` task 6.4 ticked with a pointer to the review.
- Messaging tab: the `unsupported` notice, its flag and its branch are deleted.
- Popups: both read "Aurelia <n> detected on this page." and "Open DevTools (F12) and select the Aurelia panel. The Elements panel also has an Aurelia pane."

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `messaging-tab`: MODIFIED "Aurelia 1" (no notice); ADDED "No stale version notice".
- `detection-status-ui`: ADDED "Popup points to the panel".

## Impact

`src/panel/tabs/messaging-tab.ts|html`, `src/popups/enabled-v1.html`, `enabled-v2.html`, `tests/devtools-panel.spec.ts` or `tests/dom.ts` (network noise), `tests/messaging-tab*.spec.ts`, `tests/background.spec.ts`, `e2e/tests/popup.spec.ts`, `e2e/tests/aurelia1-hook.spec.ts`, possibly `e2e/tests/router-tab.spec.ts` and `src/panel/tabs/router-tab.ts` (only if test 15's cause is there), `docs/user-guide.md` and `docs/antora/modules/ROOT/pages/index.adoc` (popup sentence), `docs/team/backlog.md`, `openspec/changes/round-19-leftovers/tasks.md`. No new permission, no dependency, no pre-hook bytes, no fixture change, no screenshot change (no screenshot shows the popup or the Messaging notice).
