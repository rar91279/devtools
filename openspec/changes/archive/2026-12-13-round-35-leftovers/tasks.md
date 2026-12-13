# Tasks

TDD: the failing repeat run or the failing unit test first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings); QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181; `scrollIntoViewIfNeeded` before mouse-based picks. Never assert DOM elements with `toBe`/`toEqual`: compare ids, counts and attributes. The pre-hook stays byte-identical (3753 bytes); `manifest.json` and `package.json` unchanged; no hook code. Never a git worktree. Commit each finished group.

## 1. Reproduce

- [x] 1.1 Repeat mode (D1): `HOOK_MEASURE=1 PROFILE_REPEAT=n` in `e2e/tests/hook-size.spec.ts` runs, per fixture, the recording-cost click loops and then Reload and profile, n times, and logs per step the `#panel-profiler` count, each panel's record button text and `hidden`, and the detection state.
- [x] 1.2 The DOM-level check: after every step `#panel-profiler` has count 1 (an `expect` on the count, not on elements). It also runs in the normal full measure.
- [x] 1.3 Run the repeat on both fixtures until it fails (the full measure failed 9 of 25 in QA); record the failing count and the log in `design.md` Results.

## 2. Cause

- [x] 2.1 Name the cause (H1, H2, H3 or another, D2) from the 1.3 log in `design.md` Results.
- [x] 2.2 Failing unit test in `tests/panel-app.spec.ts`: mount the panel with a detected app and the Profiler tab active, flip detection to not detected and back during a reload before the tab activation settles, assert exactly one `panel-profiler` id (and one per tab id). Fails on HEAD.
- [x] 2.3 Failing unit test in `tests/profiler-tab.spec.ts`: Reload and profile whose `reloadAndRecord` resolves after `detaching()` starts no poll and does not call `setRecording('profiler', true)`.

## 3. Fix

- [x] 3.1 The fix in `src/panel/panel-app.ts|html` and `src/panel/tabs/profiler-tab.ts` (D3); 2.2 and 2.3 pass. Smallest change; no new abstraction.
- [x] 3.2 Failing unit tests for "Recording state from the page on mount" (recording, idle, file only), then the mount-time `getProfilingStatus` read (D4); they pass.
- [x] 3.3 `docs/user-guide.md` and the Antora Profiler page: one sentence that the Profiler shows a recording that runs when the panel opens, if the guide does not say so already.

## 4. Verify

- [x] 4.1 The repeat (1.1) passes at least 25 of 25 runs across both fixtures.
- [x] 4.2 The full `HOOK_MEASURE=1` measure passes 25 of 25 runs across both fixtures; record the counts in Results.
- [x] 4.3 The Profiler and panel unit specs and the Aurelia 1 profiler e2e specs pass (targeted runs only).

## 5. Close

- [x] 5.1 `openspec validate round-35-leftovers --strict` and `openspec validate --all --strict`.
- [x] 5.2 Senior Engineer code-quality review; fix should-fix findings (fix `646e8c01`: clear the running poll before starting the recording state).
- [x] 5.3 `bun run build` so `dist/` is current; `dist/build/prehook.js` 3753 bytes.
