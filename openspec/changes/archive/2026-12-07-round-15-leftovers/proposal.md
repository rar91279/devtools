## Why

Round 15 passed QA with no blocking defect, but left three small faults users see and six changes not archived, so `openspec/specs` does not yet hold what round 15 built:

- The Timeline tab title says "DOM events, event bus messages, navigations and errors" and omits warnings (QA defect 1).
- Users who saved Timeline layers with an older version get Warnings off after the update (QA defect 2, second half).
- The inspector's "Turn on" for Track updates flips the setting instead of turning it on (Senior Engineer should-fix from the `in-place-switches` review, approved but not fixed).
- `round-14-leftovers`, `in-place-switches`, `store-leaf-editing`, `compare-profiles`, `aurelia-warnings` and `compat-checks` are not archived (QA defect 4).

Left out: Warnings restore on hook teardown is unit-tested only, but the hook has no teardown, so no user path reaches it. "Recording origins from now on…" on older Store records without a stack stays true for them (dispatching again records a new entry with its origin).

Roadmap feature id: `round-15-leftovers` (roadmap "Next: round 16", item 5).
Dependencies: none (built after `save-page-and-ide-refusal`, before `deterministic-timers`).

## What Changes

- Timeline tab title names warnings.
- The Timeline layer preference stores the layers that are off; a layer added after the user saved starts on. An old saved list is read once.
- "Turn on" (Track updates) only turns the setting on, on both surfaces.
- The six finished changes are archived.

Aurelia 1: the title and the layer preference behave the same (Aurelia 1 shows its own chip subset); the Updates section is not shown on Aurelia 1, so "Turn on" does not apply.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `devtools-panel`: ADDED "Timeline tab title names every layer".
- `timeline-tab-ui`: ADDED "New layers start on".
- `component-inspector`: ADDED "Turn on only turns on".

## Impact

`src/panel/panel-app.ts`, `tests/panel-app.spec.ts`, `src/panel/tabs/timeline-tab.ts`, `src/sidebar/preferences.ts`, the Timeline tab unit tests, `src/sidebar/devtools-shell.ts`, `src/panel/tabs/components-tab.html`, `src/sidebar/sidebar-app.html`, shell/inspector unit tests, `openspec/changes/archive/`, `openspec/specs/*`. User guide and Antora: the Timeline tab title if quoted; no other text changes.
