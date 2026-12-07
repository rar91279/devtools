## Why

With "Show Aurelia in the Performance panel" on, an Aurelia 1 page shows only Router, Messages and Store entries, and the setting says "Aurelia 1: only navigation and messages are shown."; Aurelia 2 also shows component activations and DOM event handlers. Aurelia 1 parity part 2 (architecture §22 R16-5).

Roadmap feature id: `aurelia1-performance-track` (roadmap "Next: round 19", item 3, draft item 5; architecture §25 R19-3).
Dependencies: round 18 `aurelia1-lifecycle-errors` (the v1 `Controller.prototype` wrap), round 18 `aurelia1-events-layer` (the v1 `handleEvent` wrap); round 16 `aurelia1-lookups-and-download` (`V1_CONTROLLER_HOOKS`).

## What Changes

- On Aurelia 1 the track emits Components entries "<name> activate" (`bind` to the end of `attached`) and "<name> deactivate" (`detached` to the end of `unbind`) for custom elements.
- On Aurelia 1 the track emits Events entries for event binding handlers, as on Aurelia 2.
- The Aurelia 1 note in the setting's help line is removed.

Aurelia 2: unchanged.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `performance-track`: REMOVED "Aurelia 1 note", "Aurelia 1 emits navigation and messages only"; ADDED "Aurelia 1 Components entries", "Aurelia 1 Events entries", "Aurelia 1 tracks".

## Impact

`src/hook/timeline.ts` (the v1 lifecycle and `handleEvent` wrappers of round 18, `spanEvent`), `src/sidebar/components/settings-page.ts` (`PERFORMANCE_TRACK_V1_NOTE`), `tests/hook-timeline.spec.ts`, `tests/settings-page.spec.ts` (or the existing settings spec), `e2e/tests/aurelia1-devtools.spec.ts` (the note assertion at line 615). User guide "Performance panel track", "Aurelia 1 limitations"; Antora `settings.adoc`, `aurelia-1.adoc`.
