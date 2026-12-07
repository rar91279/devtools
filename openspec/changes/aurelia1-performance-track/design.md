# Design

## Context

On Aurelia 2 the Timeline's `lifecycleWrapper` (`src/hook/timeline.ts`) emits a Components measure per custom element `activate`/`deactivate` (`spanLifecycle`: label `componentLabel(name, hook)`, colours `primary-dark`/`primary-light`, tooltip `<<name>> <hook> <ms> ms`, properties component, hook, id, parent), and `patchEvents` emits an Events measure per handler (`spanEvent`, which names the component with `ownerOf(binding)?.definition?.name`). The tracks are Events, Components, Router, Store and Messages (`src/hook/performance-track.ts:1`). On Aurelia 1 the track emits zero-width Router marks for history changes, Messages marks and `aurelia-store` dispatches (`store.ts:237`). Round 18 adds two v1 wraps in the v1 branch of `ensurePatches`: `aurelia1-lifecycle-errors` wraps `bind`, `attached`, `detached`, `unbind` of the v1 `Controller.prototype` once, whatever the layers; `aurelia1-events-layer` wraps the v1 listener `handleEvent` once while `events` is recorded or the profiler is on, and the Timeline gate counts the track as recording events (`timeline.ts:124`, `events: rec.events || tracking`). The settings help adds `PERFORMANCE_TRACK_V1_NOTE` "Aurelia 1: only navigation and messages are shown." on v1 (`settings-page.ts:13`, `:173`).

## Decisions

**D1 Components.** In the round 18 v1 lifecycle wrapper, for a custom element controller (`this.behavior?.elementName`) while `track.on`: `bind` and `detached` store `track.now()` in a `WeakMap` keyed by the controller and hook pair (activate, deactivate); after `attached` or `unbind` returns, a stored start gives one measure through the same code as `spanLifecycle`: label `<name> activate` or `<name> deactivate`, colours as on v2, tooltip `<<name>> activate <ms> ms`, properties component, hook and id. No `parent` property on v1 (v1 controllers keep no parent). A throw still records the error (round 18) and emits no measure. Custom attributes and template controllers emit none.

**D2 Events.** In the round 18 v1 `handleEvent` wrapper, while `track.on`: `spanEvent(binding, event, start)` after the handler returns or throws, as on v2. `spanEvent` names the component with `componentName(ownerOf(binding))` so both versions read their name. The wrap's install condition is the round 18 one; the gate already includes the track.

**D3 Setting.** `PERFORMANCE_TRACK_V1_NOTE` and its use are removed; the help line is the same on both versions.

**D4 Unchanged.** v1 Router entries stay zero-width marks from history changes; Messages and Store as today.

## Copy

Removed: "Aurelia 1: only navigation and messages are shown.". No new text; labels, tooltips and properties are the v2 ones.

## Risks

Each v1 controller hook pays one `track.on` check while the track is off, on top of round 18's `try`. A v1 view bound and never attached (a cached view) leaves a start in the `WeakMap`, which is overwritten on its next `bind` and collected with the controller.
