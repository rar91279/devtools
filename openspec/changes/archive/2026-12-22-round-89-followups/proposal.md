## Why

Round 89 QA passed with no product defect but left one observation and one review nit:
- The Profiler Record button, clicked twice before the page hook answers `startProfiling`, starts a second recording: `toggleRecording()` reads `this.recording`, which stays false until the first `start()` resolves, so the second click calls `start()` again (and Ctrl+E does the same).
- The same two-line focus check (`focused` lambda plus `realKey` with an `effect`) is copied into three Ctrl+F e2e tests (`inspector-devtools.spec.ts:301`, `resources-devtools.spec.ts:115`, `services-used-by-devtools.spec.ts:66`).

## What Changes

- Profiler: while a start is pending, a second Record click or Ctrl+E does nothing; the button keeps its label and the first start finishes as before. Reload and profile follows the same rule.
- E2E: one helper in `e2e/helpers/devtools-cdp.ts` (for example `pressFindAndExpectFocus(panel, rowSelector, label)`) replaces the three copies.

## Capabilities

### Modified Capabilities
- `profiler-tab-ui`: a second Record while a start is pending is ignored.

## Impact

Code: `src/panel/tabs/profiler-tab.ts` and `tests/profiler-tab.spec.ts`; `e2e/helpers/devtools-cdp.ts` and the three e2e specs. No hook bytes. Nothing visible changes.
