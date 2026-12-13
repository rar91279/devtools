# Tasks

TDD: the failing unit test first in each group. Developers run only the touched spec files and `bun run lint` (zero warnings); QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181. Never assert DOM elements with `toBe`/`toEqual`. Pre-hook unchanged (at most 3840 bytes); `hook.js` under 249,800 bytes; `manifest.json` and `package.json` unchanged. Never a git worktree. Commit each finished group.

## 1. DevTools close (audit 1)

- [x] 1.1 Failing unit tests: Timeline recording off, live watch unsubscribed, Break watch restored, picker stopped and overlay removed after the devtools-closed message.
- [x] 1.2 Add the calls to the devtools-closed handler (D1), with `unwatchAll` in `watch.ts` and `clearAll` in `property-watch.ts`; 1.1 passes.

## 2. Debug values freed (audit 5)

- [x] 2.1 Failing unit test: ten `getServiceState` reads and ten `getOverrideContextForNode` reads keep the lookup size of the first.
- [x] 2.2 Wrap both in `readRoot` (D2); 2.1 passes.

## 3. Event wrapper (audit 6)

- [x] 3.1 Failing unit test: a throwing `value` getter on the target; the handler runs once and its result returns.
- [x] 3.2 Guard the recording lines and `spanEvent` (D3); 3.1 passes.

## 4. Warn wrapper (audit 11)

- [x] 4.1 Failing unit tests: `console.warn` is the original after install with the layer off, and again after the layer turns off and after DevTools closes.
- [x] 4.2 Install the wrapper on layer on, restore on off, close and teardown (D4); 4.1 and the existing "Console stays the page's" tests pass.
- [x] 4.3 Real Chrome: Console source link of a page warning before and after; record in Results. Targeted e2e: the warnings Timeline specs on both fixtures (Aurelia 1 first).

## 5. Profiler start guard (audit 18)

- [x] 5.1 Failing unit test: double start keeps the activities and one observer.
- [x] 5.2 The guard in `start()` and the disconnect in `requests.install()` (D5); 5.1 passes.

## 6. Close

- [x] 6.1 Targeted e2e on both fixtures: the property-watch, picker and Profiler specs.
- [x] 6.2 `openspec validate audit-hook-cleanup --strict` and `openspec validate --all --strict`.
- [x] 6.3 Senior Engineer code-quality review; fix should-fix findings. Approve, 3 findings, none actionable; no fix commit.
- [x] 6.4 `bun run build`; record `hook.js` and `prehook.js` sizes.
