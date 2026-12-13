## Why

The round 35 QA did not pass on one defect. The full `HOOK_MEASURE=1` measure's Reload and profile step failed 9 of 25 runs (5 on Aurelia 2, 4 on Aurelia 1, on the round 34 QA build and HEAD alike): after Reload and profile the Profiler status stays empty for 15 s. A QA probe found two `#panel-profiler` panels in the Aurelia panel at that moment. The first belongs to the Profiler instance that started the recording: it records and polls, its `liveText` reads "Recording… 14 s, 1 activity", but its screen is frozen at "Recording… 0 s, 0 activities". The second is a fresh, idle Profiler tab that shows Record. A user sees Record while the page records. The reload-only repeat (`RELOAD_REPEAT=10`) never fails; it shows only after the click loops of the recording-cost modes.

Roadmap feature id: `round-35-leftovers` (roadmap "Next: round 36", item 0, the only item). Dependencies: none.

## What Changes

- Reproduce the double mount with a loop that runs the click loops and Reload and profile as the full measure does, with a DOM-level check that exactly one `#panel-profiler` exists after every step.
- Find the cause (the suspect area is `src/panel/panel-app.html` `if.bind="showTabs"` and `repeat.for="tab of mountedTabs"` when detection changes during the reload) and fix it test-first: a failing unit test that mounts the panel and flips detection during a reload.
- The Aurelia panel mounts each tab at most once at any time; a tab instance that is detached stops its timers and starts none afterwards, even when an `await` it started resumes later.
- A Profiler tab that mounts reads the recording status from the page hook, so it never shows Record while the page records: it shows Stop and the live recording text and polls until the recording stops.
- The loop passes at least 25 of 25 and the full measure 25 of 25 runs.

Aurelia 1: the defect shows on both versions; the loop and the full measure run on both fixtures.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `devtools-panel`: each tab is mounted at most once, also when detection changes during a reload.
- `profiler-tab-ui`: a mounting Profiler tab takes the recording state from the page.

## Impact

`src/panel/panel-app.ts|html` (tab mounting), `src/panel/tabs/profiler-tab.ts` (mount-time status read, no timers after detaching), `tests/panel-app.spec.ts`, `tests/profiler-tab.spec.ts`, `e2e/tests/hook-size.spec.ts` (a repeat mode over the full step and the one-panel check), `docs/user-guide.md` and the Antora Profiler page if the visible behaviour needs a sentence. No new dependency, permission, manifest change or pre-hook byte; no hook code (the hook already answers `getProfilingStatus`).
