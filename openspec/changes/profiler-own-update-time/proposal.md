## Why

When a component's own hook (`binding`, `attaching`, Aurelia 1 `bind`) sets a property and its bindings update right there, Ranked counts that update time twice: once in the component's own time (the activation span) and once in its Updates. The component looks slower than it is, and the guide has to warn about it.

Roadmap feature id: `profiler-own-update-time` (roadmap "Next: round 27", item 7; backlog #83). Dependencies: none; before item 8 (both change `profiler.ts` and `profile-file.ts`).

## What Changes

- While recording, each binding update notes the span open on top of the profiler's stack (one array read, no allocation per update).
- At snapshot, each activation-family span gets `ownUpdates`: the update time of its own component's bindings that ran inside it. Own time and Aurelia time subtract it; the component's Updates keep it, so the time is counted once. The span detail shows "updates inside 1.2 ms" when there are any.
- Saved profiles: `ownUpdates` is optional; older profiles load and rank as before; no file version change.
- Aurelia 1 and 2 (shared accounting). The two guide sentences about the double count go.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `profiler-recording`: ADDED "Own update time inside activation spans".
- `profiler-tab-ui`: ADDED "Updates inside a component's own hooks counted once".

## Impact

`src/hook/profiler.ts` (`update`, `updateSpans`, `snapshotSpan`), `src/shared/profile.ts` (`workTime`, `ownTime`, `aureliaTime`, `rank`), `src/panel/profile-file.ts` (`isSpan`), `src/panel/tabs/profiler-tab.ts` (detail line), `profile-compare.ts`, shared types, a fixture hook, user guide and Antora. No permission, dependency or pre-hook byte; the recording path gains one array read per update.
