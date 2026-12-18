## Why

The round 61 ponytail review left two points (roadmap "round 61" status):

- Should fix, pre-existing: in `src/hook/timeline.ts` the event wrapper counts every handler it runs as a recorded handler (`depth++`, then `leaveHandler(outer)`), even when it pushed no Events row. With the Event bus recorded, the Events layer off and the Performance track on (`track.on`), a click handler that publishes and then writes loses the write's cause: the publish starts its cause at depth 1, and `leaveHandler` puts back the handler's outer cause, `undefined`. The round 61 warnings-only fast path hides the same bug for warnings only.
- Nice to have: the "Caused by" parent text getter, `showCause()` and the template line are copied in `messaging-tab` and `store-tab` (and the parent text in `timeline-tab`).

Feature id: round 61 leftovers of `log-causes` and `warning-owners`. Dependencies: none.

## What Changes

- The event wrapper still calls `enterHandler()` (a top-level handler starts without a cause) and still names the handler owner for warnings, but counts depth and calls `leaveHandler` only when it pushed an Events row. The warnings-only fast path goes, since the general path now does the same for warnings.
- One helper for the "← parent" suffix of a cause in `src/panel/tabs/origin-note.ts`, used by the Messaging, Store and Timeline tabs. No visible change.

Aurelia 1: both parts are version independent (the event wrapper is shared); unit tests cover the wrapper, the existing Caused by e2e runs on both fixtures.

## Capabilities

### Modified Capabilities
- `timeline-recording`: a handler that records no Events row does not hide the cause of a publish inside it.

## Impact

- `src/hook/timeline.ts` (`eventWrapper`), `tests/hook-timeline.spec.ts`.
- `src/panel/tabs/origin-note.ts`, `messaging-tab.ts`, `store-tab.ts`, `timeline-tab.ts`, their unit tests if they assert the getter.
- No new dependency, permission or manifest entry; no pre-hook byte; `build/hook.js` should shrink a little (the fast path goes).
