## Why

The round 13-14 code review found one must-fix (M1): in `src/hook/timeline.ts` `patchBusOf`, `recordPublish(this, channel, message)` runs outside the `try` that guards `publishTap`. On Aurelia 1 every `router:navigation:*` publish goes through `recordV1Navigation`, and `src/hook/router-v1.ts` `v1NavigationEvent` runs `String(output)` on the rejection reason, which throws for `Object.create(null)` or a symbol. That throw escapes into aurelia-router's own `publish('router:navigation:error')`, so a DevTools recording can break the app's navigation error handling. The user decided: "plan fix M1 for round 15".

The round 14 QA pass left two visible defects: in the Services detail toolbar the state word ("created") floats in the middle between the name and the open actions, because `.services-summary` and `.open-actions` both take `auto` margins; and after Add or Delete in the inspector the parent row's one-line preview stays stale until the inspector refreshes. None of the seven round 14 changes is archived.

Roadmap feature id: `round-14-leftovers` (roadmap "Next: round 15", item 1; architecture §21 R15-1).
Dependencies: none.

## What Changes

- Our work in the event aggregator's `publish` wrapper runs entirely inside `try`; the Aurelia 1 navigation error text is built without throwing ("Navigation failed" when the reason cannot be turned into text).
- The Services detail toolbar shows the state word right after the lifetime chip; only "Open in Sources" and "Open in editor" sit at the right end.
- After Add or Delete the parent row's preview is read again together with its children.
- The round 14 changes are archived after a spec sync check.

Aurelia 1: M1 is an Aurelia 1 path; the other two fixes behave the same on both versions.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `timeline-recording`: ADDED "Recording never breaks the page's publish".
- `services-tab`: ADDED "Detail toolbar order".
- `component-live-state`: ADDED "Parent preview follows Add and Delete".

## Impact

`src/hook/timeline.ts`, `src/hook/router-v1.ts`, `tests/hook-timeline.spec.ts`, `tests/router-v1.spec.ts` (or the existing v1 router test file), `src/panel/tabs/services-tab.css`, `e2e/tests/services*.spec.ts`, `src/sidebar/components/property-list.ts`, `tests/property-list.spec.ts`, `openspec/changes/archive/`. No user guide text changes except the Services screenshot.
