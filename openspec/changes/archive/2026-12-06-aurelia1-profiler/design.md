# Design

## Context

Round 11 profiling (`profiler.ts`) wraps the v2 `Controller` activate/deactivate and, lazily, the view-model prototype hooks with a wrap-and-restore helper that keeps `wrapper -> original` in a `WeakMap` (so Open in Sources unwraps it). The owner stack (`profiler-rethink.md` §3.2) attributes requests. On v1 `startProfiling` returns `{ error: 'unsupported' }` and `panel-app.ts` `barTabs` leaves the tab out.

## Decisions

**D1 Controller spans.** Find `aurelia-templating`'s `Controller.prototype` through a live v1 controller (`v1.ts` walks them from the app root), by shape (`bind`, `attached`, `detached`, `unbind` functions, `view`, `viewModel`). Wrap at Start, restore at Stop if still ours. `activate` span: from `bind` entry to `attached` exit of the same controller; `deactivate`: from `detached` entry to `unbind` exit. A controller bound but never attached closes its span at `unbind` (labelled as today's cut activation).

**D2 Hook spans.** Inside the controller wrapper, before calling through, wrap the view model's prototype hooks found by `methodOwner` (never `Object.prototype`): `bind`, `attached`, `detached`, `unbind` → `hook`; `canActivate`, `activate`, `canDeactivate`, `deactivate` → `router-hook`, the latter also from the router's own calls (they are called on the view model, so the prototype wrap sees them). Promise results give `waiting`. Instance-field hooks are not wrapped (as v2). As built: the router calls `canActivate` and `activate` on a routed view model before its controller exists, so the hook also wraps `CompositionEngine.prototype.ensureViewModel` (found by shape through the root container) and wraps the hooks of the view model it resolves, before the router's next step runs. Such a router-hook span has no component until the controller binds.

**D3 Navigation spans.** From the v1 router events of `aurelia1-navigation-rows` (`processing` → start, `success|canceled|error` → end).

**D4 Requests.** Unchanged wrappers; the owner is the top of the shared owner stack, so a fetch in a v1 `activate` is attributed to it. `aurelia-fetch-client` calls the global `fetch`, so no extra wrapper; if a test shows it captured `fetch` early, wrap `HttpClient.prototype.fetch` through the container (`httpClientClass` already finds it).

**D5 Names.** Activity names as v2; the fallback for v1 is "Activity" (v1 has no Updates rows).

**D6 Panel.** `barTabs` no longer filters Profiler on v1. The legend renders a type only when the selected activity has at least one span of it (both versions; a v2 profile without templates loses that chip too, which is right). The v1 notice and its template go.

**D7 Reload and profile (as built).** v1 has no first-controller trap, so a profile armed by a reload wraps the v1 controller on `aurelia-composed`; the startup activations before that are not recorded.

## Copy

- No new words except the fallback activity name "Activity".
- Removed: "The Profiler needs Aurelia 2", "This page runs Aurelia 1. The Timeline shows its navigations, messages and errors."

## Risks

v1 `Controller` method names are public but undocumented; detection is by shape and a missing method disables only that span kind. v1 `attached` runs after the whole tree is bound, so a parent's `activate` span contains its children's, as on v2.
