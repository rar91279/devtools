## Context

HEAD `a56caa41`. Checked at HEAD:
- `src/panel/tabs/profiler-tab.ts:494` `toggleRecording()` awaits `this.recording ? this.stop() : this.start()`; `start()` (`:498`) awaits `debugHost.startProfiling()` and only then calls `startRecordingState(0)`, which sets `recording`. Nothing marks a pending start, so a second click in that window calls `start()` again. Ctrl+E (`:986`) calls the same `toggleRecording()`. `reloadAndProfile()` (`:563` area) sets the recording state after its own await.
- The three e2e copies: `inspector-devtools.spec.ts:301-304`, `resources-devtools.spec.ts:115-118`, `services-used-by-devtools.spec.ts:66-69`, each `const focused = () => panel.eval(...)`, `realKey(panel, 'KeyF', 'f', 2, { target, effect })`, `expect.poll(focused).toBe(label)`, `expect(await stable(focused)).toBe(label)`. `stable` is a local helper in each file or imported; check at build time.

## Verify first

1. Unit, failing first in `tests/profiler-tab.spec.ts`: `startProfiling` returns a promise the test resolves by hand; call `toggleRecording()` twice before resolving; expect one `startProfiling` call, then `recording` true after resolve, and one "Recording started" announcement.
2. Same for Ctrl+E pressed twice and for `reloadAndProfile()` called while a start is pending (one hook call each).
3. A start that fails (hook error) clears the pending flag, so Retry and a later Record work (unit).

Results (round 90 developer): 1 and 3 failed before the fix (the second click started a second recording, "Stop" before the hook answered) and pass after it; 2 covered by the same test (Ctrl+E and Ctrl+Shift+E while a Record start is pending) and by "ignores Record while Reload and profile is pending" (one `reloadAndRecord`, no `startProfiling`). `stable` lives in `e2e/helpers/stable.ts` and is now imported by the helper only.

## Decisions

**D1 Pending flag.** A private `starting` flag set at the top of `start()` and `reloadAndProfile()` and cleared in `finally`. `toggleRecording()` returns at once while `starting` is true. The button label stays "Record" (no new visible state: the hook answers within milliseconds; the UX expert agrees, no "Starting…" text, per the noise rule). `stop()` is unchanged.

**D2 One e2e helper.** `e2e/helpers/devtools-cdp.ts` exports a helper that takes the panel, the row selector and the expected accessible name, presses Ctrl+F through `realKey` and asserts focus with `expect.poll` and a stable read. The three tests call it. Move `stable` into the helpers file if it is defined per spec. No behaviour change in the tests.

**D3 Archive round 89.** `round-88-followups`, `find-in-tab-roots` and `release-candidate-3` were archived in the planning commit with `--skip-specs`: every task ticked, and each requirement of their deltas ("Repeatable unit suite", "Find on a tab root stays in the panel", "Release candidate 2.0.0-rc.3", "Release candidates are prepared locally", "Relationship and rights note") is in `openspec/specs` with the same text (compared block by block).

## Copy

None.

## Risks

- A start that never answers would leave Record dead: the hook call has the debug host's eval timeout and resolves with an error, which clears the flag (Verify 3).
