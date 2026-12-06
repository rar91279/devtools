# Design

## Context

See proposal: our Messages log retained router payloads, and `queryObjects` from an inspected-window eval does not collect detached components. The extension has no `chrome.debugger` permission, so `HeapProfiler.collectGarbage` is not available to it.

## Decisions

**D1 Weak payloads.** `message-log.ts` stores `{ ref: WeakRef }` for object and function payloads and `{ value }` for primitives. `payload(seq)` returns `not-found` when the target is gone (the Messaging tab already says "This message is no longer kept in the page"); `json(seq)` returns `{ error: 'The payload is no longer in memory' }`. The sanitized `entry.payload` shown in the tab is unchanged.

**D2 Garbage collection by pressure.** Hook method `collectLeakGarbage()`: allocates 200 arrays of 25 000 numbers ten times (about 400 MB of short-lived memory, about 150 ms) and then returns how many second-trip components are still alive and would be reported (same rule as `finishLeakCheck`). The panel's Check calls it up to 5 times while the answer is above 0, then runs the existing `queryObjects` + `finishLeakCheck`. Allocation happens before any `deref`, so the job's kept-objects list cannot keep a target alive.

**D3 Selected element.** `LEAK_FINISH` passes `$0` (Command Line API) to `finishLeakCheck(gc, listeners, selected)`. A leaked component whose host element is `$0` gets reason `{ kind: 'selected' }`.

**D4 Retaining path.** For each leaked component still without a listener, message, interval, signal or selected reason, the hook searches breadth first from: own data properties of `window` (not accessors, not DOM nodes, not the extension's own globals), and the instances already created for the root container registrations of each app (labelled `service <class name>`). It follows own enumerable data properties, array items, Map values and Set items, never calls getters, does not enter DOM nodes or functions, stops at depth 8 or 20 000 objects. A hit on the view-model, the controller or the host element gives `{ kind: 'path', path }` with `window.cache.pages[0]` or `service UserStore.pages[0]` style text.

**D5 No reason help.** `LeakedComponent.className` carries the view-model class name. The panel's no-reason text names it (see Copy).

**D6 Weak log.** `logLeak(name)` logs `new WeakRef(viewModel)` (one, or an array of them) with the label `<name> (weak reference: expand [[WeakRef]] to see it)`.

**D7 Counts by name.** `MemoryCounts.componentNames: Record<string, number> | null` from the same tree walk (v2 and v1). The Memory tab shows one line above the table:
- one snapshot: `On the page: <n> components, <n> bindings. Most used: user-card ×3, counter ×2, …` (top 5 names);
- two or more: `Since snapshot <n>: +1 component (user-card +1), +12 bindings.` listing every changed count row in table order, with up to 5 changed names (largest change first) in brackets after components; `Nothing changed since snapshot <n>.` when nothing changed.

## Copy

- Reason `selected`: `Selected in the Elements panel ($0). Select another element to free it.`
- Reason `path`: `Still referenced from <path>`
- No reason: `No reason the extension can see. In Chrome's Memory panel, take a heap snapshot, type <ClassName> into the Class filter, select a row and read Retainers: the first entry that is not Aurelia's keeps it.`
- Log title: `Logs a weak reference, so the component can still be freed.`
- Payload gone: `The payload is no longer in memory`

## Risks

Allocation pressure is a heuristic: a page close to its heap limit could be pushed into an out-of-memory crash. 40 MB at a time of arrays dropped at once keeps that risk low; it only runs on Check. The path search can miss holders behind closures, getters, WeakMaps or deeper than 8 steps; the no-reason text covers that.

## Implementation notes

- With a real collection, the Aurelia 1 `leaky-panel` lost its controller while its `resize` listener kept the view-model: v1 view-models do not point back at their controller. A second-trip record now counts while either its controller or its view-model is still in memory; without the controller it is always reported as leaked, and the reasons come from the items it added.
- The panel calls `collectLeakGarbage` at most 5 times; each call allocates about 400 MB in ten 40 MB steps (one call was enough on both fixtures).
