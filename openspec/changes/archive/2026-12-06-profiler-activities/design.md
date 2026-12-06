# Design

## Context

`src/hook/profiler.ts` opens a frame on the first record, closes it on the next `requestAnimationFrame` or after 100 ms, and stores `ProfileSpan`s (`activate`/`deactivate` with `awaited`) and per-binding update cost. One patch point feeds it: the `Controller.prototype.activate/deactivate` wrapper in `timeline.ts`, shared with the Timeline, the Performance track, error capture and pending activations. Spikes S4 and S5 (`architecture.md` §17.6) checked the new wrappers and the activity rule on the v2 fixture with Aurelia 2.0.0-rc.2.

## Decisions

**D1 Activities.** An activity opens at the first record while none is open. It closes when (a) no span is waiting, (b) no request with `by` in this activity is in flight (item 2), and (c) 100 ms passed since its last record; a timer re-checks only while an activity is open. At 30 s it is cut (`cut: true`). Trigger, by the first record: a navigation start (`Navigation to <path>`), a DOM event through the existing `handleEvent` tap (`<type> → <method>()`, as the Timeline names it), a root `activate` (`<name> activate`), otherwise `Updates`. Caps: 500 activities or 20,000 spans, then recording stops with `truncated: 'activities' | 'spans'`.

**D2 View-model hook spans.** While recording, the `activate` wrapper calls `wrapVmHooks(viewModel)` for custom elements: for each of `binding`, `bound`, `attaching`, `attached`, `detaching`, `unbinding`, `canLoad`, `loading`, `loaded`, `canUnload`, `unloading` it finds `methodOwner(viewModel, hook)` (never `Object.prototype`) and wraps that prototype method once per recording. The controller tests hooks with `'binding' in viewModel` (`HooksDefinition`), so wrapping an existing function changes nothing else (S4). The wrapper pushes the owner stack, reads `now()`, calls the original with the same `this` and arguments, pops, and records a span `{ kind: 'hook' | 'router-hook', label: hook, componentId, name }` whose `end` is the return or, for a promise, the settle, with `waiting` = settle − return. The original return value and rejection pass through. Hooks defined as instance fields (arrow functions) are not wrapped and stay in the activation's own time (S4); the user guide says so.

**D3 Restore.** A `WeakMap<wrapper, original>` and a per-recording list of `{ proto, hook, wrapper }`. At Stop (and on the DevTools-closed message) each entry is restored when `proto[hook] === wrapper`; otherwise the wrapper stays as a pass-through behind `profiler.on` (someone wrapped after us, S4). HMR makes a new class; its prototype is wrapped at its next `activate`, the old one is restored normally (S4: `@aurelia/vite-plugin` wraps only `created` and `dispose`).

**D4 Template spans.** `compile`: wrap `TemplateCompiler.prototype.compile` (found as `methodOwner` of the `ITemplateCompiler` resolver's instance through `registeredInstance`, never resolved) while recording; it runs only on a real compile, once per definition (S4: `Rendering.compile` ran 3 times for 2 definitions because of cache hits). Label `<name> template compiled`. `render`: wrap `Rendering.prototype.render(controller, …)` and record custom element controllers only; label `<name> rendered`. Both are restored like D3.

**D5 Navigation spans.** The existing `EventAggregator.publish` tap (`au:router:navigation-start/end/cancel/error`) opens a `navigation` span labelled with the path and ends it on end, cancel (`cancelled`) or error (`error` text). Router hook spans that start while it is open take it as parent.

**D6 Owner stack.** One array in the profiler. Every wrapper pushes `{ spanId }` before the synchronous call and pops after it returns (also on throw). `profiler.owner()` returns the top. It is the only source of `by` in item 2 and of "added in" in item 6.

**D7 Parent.** A span's `parent` is the top of the owner stack when it starts; else the open navigation for router hooks; else the nearest custom element ancestor's open `activate` span; else `null`.

**D8 Snapshot v3.** `stopProfiling()` returns `ProfileSnapshotV3` (`architecture.md` §17.1) with `timeOrigin = performance.timeOrigin`, spans per activity in start order, `otherRequests: []` until item 2. Update cost per component is one `update` span per component per activity (`count`, start of the first update, total time as `end − start`). `getProfilingStatus()` returns `{ recording, activities, spans, truncated }`.

**D9 Adapter.** Until `profiler-waterfall`, `src/shared/profile.ts` maps v3 to the panel's current frames: one frame per activity, `activate`/`deactivate` spans as today, hook and router-hook spans folded into their activation, `waiting` as `awaited`. The adapter and v2 types are deleted in item 3.

**D10 Source unwrap.** `lifecycleHookSource` follows the profiler's `WeakMap` to the original function and accepts the router hook names; Open in Sources from the inspector's lifecycle hooks list still opens the user's code while recording (S4 found it returned our wrapper).

## Copy

No UI copy changes in this item; the panel keeps today's frames view through the adapter. Activity names (used by item 3): "Navigation to /users/1", "click → increment()", "toggled-panel activate", "Updates".

## Aurelia 1 and 2

Aurelia 2 only; `startProfiling` still answers `{ error: 'unsupported' }` on Aurelia 1.

## Risks

- A wrapped prototype is visible to the app while recording (`binding.toString()`); restored at Stop.
- Arrow-field hooks are not seen; documented.
- A hook that never settles keeps its activity open until the 30 s cut.
