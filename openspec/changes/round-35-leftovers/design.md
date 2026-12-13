## Context

Round 35 QA (HEAD `a6a87d37`, no `src/` change since the round 34 QA build `29dddac3`): the full `HOOK_MEASURE=1` measure failed 9 of 25 runs at the Reload and profile step, at reloads 1 to 3, on both fixtures and both builds. A temporary probe found two `#panel-profiler` elements: the instance that pressed Reload and profile is recording and polling with `liveText` "Recording… 14 s, 1 activity" while its DOM still reads "Recording… 0 s, 0 activities"; a second, idle instance shows Record. `RELOAD_REPEAT=10` (reloads only, no click loops) passes 10 of 10.

Code read on HEAD `ab5eec72`:
- `panel-app.html` renders the tabs as `<main if.bind="showTabs">` around `repeat.for="tab of mountedTabs"` with one `au-compose` per tab. `showTabs` is `hasTabs && tabsShown`; `hasTabs` is `status.isDetected || fileOnly`, so a detection flip during a reload removes and re-adds every tab.
- `mountedTabs` returns `this.tabs` with an app and a new filtered array for a file only.
- `ProfilerTab.reloadAndProfile` awaits `stop()`, `readPage()` and `reloadAndRecord` before it sets `recording` and starts `pollTimer`. `detaching()` stops the poll and clears `shell.profilerTab`; nothing stops an `await` that resumes after `detaching()`.
- `ProfilerTab.poll` runs only while `root` is connected and not inside `[hidden]`.
- A Profiler tab that mounts never asks the hook whether it records, so a fresh instance shows Record while the page records.

## Goals / Non-Goals

**Goals:**
- Exactly one `#panel-profiler` (one per tab id) at any time, through any detection change.
- A detached tab instance starts no timer and changes no shell state after its `detaching()`.
- A Profiler tab that mounts while the page records shows Stop and the live text, and polls.
- The full measure passes 25 of 25 runs.

**Non-Goals:**
- Any change to the hook, the pre-hook or the recording format.
- Any other tab's behaviour beyond "mounted at most once".

## Decisions

D1. Reproduce first. `HOOK_MEASURE=1` gets a repeat mode (`PROFILE_REPEAT=n`) that runs, per fixture, the five recording-cost modes' click loops and then Reload and profile, n times, and asserts `#panel-profiler` count 1 after each step, logging the count, each panel's record button text and `hidden`, and the detection state. The failing count goes in Results.

D2. Hypotheses to check against the log, in this order:
- H1: detection flips to not detected and back during the reload; `if.bind="showTabs"` deactivates the old tabs while their activation or an `au-compose` promise is pending, and the old view's DOM stays connected while a new set mounts.
- H2: `reloadAndProfile` resumes after its instance's `detaching()`, sets `recording` and starts `pollTimer` on a detached instance (the frozen text and the live poll fit this).
- H3: `repeat` re-renders because `mountedTabs` returns a new array, mounting a second tab set beside the old.
Name the cause in Results; more than one may hold.

D3. The fix, whatever the cause: the tab set is not unmounted by a transient detection change during a reload (tabs stay mounted while the page reloads, the notice shows above them), and `ProfilerTab` ignores any resumed `await` after `detaching()` (a `detached` flag checked before starting timers or writing shell state). Smallest change that makes the D1 loop and the unit test pass; no new abstraction.

D4. On `attached()` (not in `fileOnly`), the Profiler tab calls `getProfilingStatus()`. When the page records it sets `recording`, `startedAt` from the status if the hook gives one (otherwise now), the live text, and starts the poll; when the call errors or the page does not record it stays idle. No new hook field unless the start time is missing and the test needs it; then the text counts from mount.

## Risks / Trade-offs

- Keeping tabs mounted through a not-detected gap may show stale rows for one refresh; each tab already reloads on `onDetected`. If the cause shows that unmounting is needed (for example a page that loses Aurelia for good), the fix keeps the unmount for a settled not-detected state and only drops it for the gap inside a reload; the unit test covers both.
- An extra `getProfilingStatus` call per Profiler mount: one eval, only on mount.

## Results

- D1 on the HEAD build: `PROFILE_REPEAT=6` failed at Aurelia 2 run 5 reload 1, `PROFILE_REPEAT=10` twice at Aurelia 2 run 2 reload 0 (after 4 and 10 fixture runs). The logged state at the failure: one `#panel-profiler`, showing Record, its view-model `recording: false`, `liveText` empty and `profile: null`, detection `detected`. The instance that pressed Reload and profile had set `recording` and cleared nothing; a `profile` of `null` with `recording: false` is only a fresh instance, so the Profiler tab was mounted again during the reload. The 1 s detection poll did not catch the state between, so no log line shows checking.
- Cause: H1. The reload passes through `checking` (the page global is reset), `showTabs` goes false and every tab unmounts and mounts again; the new Profiler shows Record while the page records. The two panels QA saw are most likely the same remount caught while the old view was still connected (not seen in these runs). H2 holds as a guard (a start or reload call that resolves after detaching), H3 does not (`mountedTabs` returns `this.tabs` with an app). A further race found in the code (H4): after Reload and profile the first status poll can reach the page that is still unloading, which answers not recording, and `poll` stopped the new recording.
- Fix: `hasTabs` stays true while the state is `checking` with a known version (a reload of a detected page) and the extension is not invalidated; not found, disabled and invalidated still unmount. `ProfilerTab` has a `detached` flag checked after the `startProfiling` and `reloadAndRecord` awaits; on `attaching` (not file only) it reads `getProfilingStatus` and, while the page records, shows Stop, the live text (seconds from mount) and polls. After Reload and profile the poll ignores "not recording" until the page has answered recording once (`awaitingReload`); a reload that never records stays at "Recording… 0 activities" until Stop.
- Unit: `tests/panel-app.spec.ts` "keeps each tab mounted once while a reload passes through checking" failed on HEAD (a new Profiler instance), passes; `tests/profiler-tab.spec.ts` "resolves after detaching", "still unloading" and the three mount cases failed on HEAD, pass.
- After the fix: `PROFILE_REPEAT=13` passed, 26 of 26 fixture runs (130 reloads). Full `HOOK_MEASURE=1` measure `--repeat-each=25`: 150 passed (6 tests x 25, both fixtures in each real-DevTools run). Targeted e2e: the six Profiler and reload specs 36 passed, 4 skipped (measure-only); the Aurelia 1 profiler specs `--repeat-each=3` 27 passed.
