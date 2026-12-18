## Context

Code read on HEAD `eb779897`.

- `src/hook/timeline.ts` `recordWarning(text, stackOf)` pushes a `warnings` row (or raises `count` of the known row for the same text). `componentOf(controller)` gives `{ componentId, componentName }` and is spread into event, navigation and watched-change rows.
- The Aurelia 2 lifecycle wrapper (`lifecycleWrapper`, on `Controller.prototype.activate`/`deactivate`) runs for custom elements while `gate.lifecycle || deps.onError || profiler?.on || pending?.on`; it is installed by `patchLifecycle`/`patchLifecycleOf` under the same condition. The Aurelia 1 wrapper is `v1-timeline.ts` `patchLifecycle` (`bind`, `attached`, `detached`, `unbind`).
- `eventWrapper(owner)` is shared by Aurelia 1 and 2 and knows `owner(this)` for each recorded event handler; `depth` counts nested handlers.
- The exclude rules match `componentName`, so a Warning row with a component is excluded by a component rule without new code.
- Fixtures: "Warn twice" is a click handler on the root `app` of both fixtures (Aurelia 1 through `aurelia-logging`, which prints `WARN [...]`).

## Measure first

1. With a temporary counter in `recordWarning`, record the Timeline on both fixtures, load, click "Warn twice", open and close the toggled panel, and navigate the router: count warnings with a lifecycle component, with an event owner, and with neither. Record the counts in Results.
2. `HOOK_MEASURE` install and Timeline with 500 clicks against `eb779897`, warnings layer on (the lifecycle wrapper may now run where it did not before). Stop rule: if the cost is outside the run-to-run spread, keep only the event-owner source and record why.

## Decisions

**D1 One current component.** A `let current: Controller | undefined` in `createTimeline`. The lifecycle wrapper saves the outer value, sets `current = this` before `orig.apply` and restores it in `finally`; work after an awaited lifecycle promise runs with the outer value (no component), never a wrong one. The event wrapper does the same with `owner(this)` when it records. Aurelia 1's wrapper gets a setter through `ctx` (same save and restore). No stack array, no map.

**D2 Lifecycle wrapper while warnings record.** The gate that installs and runs the lifecycle wrapper also opens while `rec.warnings` is on, so a warning in a lifecycle hook finds its component without the lifecycle layer on.

**D3 Row fields.** `recordWarning` spreads `componentOf(current)` into a new row. A repeated text keeps the component of its first row (the row is one per text; the count says how often).

**D4 No panel change.** The Timeline tab already renders `componentId`/`componentName` for any layer; verify with a unit test on a warnings row, and fix only if a layer check hides it.

## Results

- Measure first 1 (record, Warn twice, Toggle Panel twice, router links, on both fixtures): the only warning is Warn twice (2 prints, one row). With the events layer it names `app` through the event owner on both fixtures; lifecycle source 0, neither 0. With only the warnings layer it first named none, so the event wrapper now also runs while warnings record and names the owner there too (`fb8a2d6f`). The lifecycle source is covered by unit tests only; no fixture warns in a hook.
- Measure first 2: `HOOK_MEASURE` "measure recording cost", interleaved, 3 runs each, base `eb779897` hook vs the `a3fde773` hook, Timeline with all layers: 500 clicks Timeline median 7.6/8.5/8.2 vs 8.1/8.5/9.0 ms (Aurelia 2) and 12.1/7.0/9.6 vs 11.9/12.8/11.2 ms (Aurelia 1), idle 4.8-6.8 vs 5.0-6.5 ms (v2). Within the run-to-run spread (single runs range 6.2-14.6 ms), so both sources stay.
- Hook bytes: `build/hook.js` 246,667 -> 246,900 (+233), bar 249,800.
