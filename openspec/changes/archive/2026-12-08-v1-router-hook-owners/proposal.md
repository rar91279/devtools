## Why

On Aurelia 1 the first `canActivate` and `activate` of a routed view-model run before its controller exists. Their Profiler rows have no component name, and a listener or subscription added in `activate` gives Check for leaks no reason ("No reason the extension can see"). Both are listed as Aurelia 1 limits in the guide.

Roadmap feature id: `v1-router-hook-owners` (roadmap "Next: round 25", item 2; closes backlog #105 and #106). Dependencies: before `v1-app-start-profile` (it reuses this change's helper; both touch `profiler.ts` `wrapV1`).

## What Changes

- One helper `wrapV1RouteViewModels` in `src/hook/v1.ts` wraps `CompositionEngine.ensureViewModel` and reports each routed view-model; the profiler's private copy goes.
- Profiler: a router-hook span without a controller is named after the view-model's element (or its class in kebab case) and gets the component id once the controller binds.
- Check for leaks: while armed, the routed view-model's router hooks are attribution points; an item added there gets its component when the controller binds. Reasons read "added in activate()".

## v1 behaviour

Aurelia 1 only. Aurelia 2 creates the controller before its router hooks run and is unchanged.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `profiler-recording`: ADDED "Aurelia 1 router hooks before the controller".
- `leak-check`: ADDED "Aurelia 1 router hook reasons".

## Impact

`src/hook/v1.ts` (helper), `src/hook/profiler.ts` (`hookAround`, `v1Start`, `wrapV1`), `src/hook/leaks.ts` (stack entries for router hooks, pending items), unit tests; Aurelia 1 fixture `leaky-page` route under `?leak` (rebuild the v1 fixture); e2e. No permission, dependency or pre-hook byte; no hook method added.
