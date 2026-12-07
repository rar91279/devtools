# Design

## Context

On Aurelia 2, `patchEvents` (`src/hook/timeline.ts`) wraps the listener binding's `handleEvent` once: `profiler.event(type, handler)` while profiling, an `events` row (`recordEvent`: title the event type, `detail.target`, `detail.handler`, the owner component, payload fields) while recording, `detail.error` on a throw. `V1_LAYERS` (`timeline.ts:60`, `timeline-tab.ts:28`) drop `events` on Aurelia 1; the panel's v1 empty text is "… Messages, navigations and errors show up here."; on v1 `profiler.ts` names every non-navigation activity "Activity". Round 17 added `createV1BindingOwners()` (`src/hook/v1-bindings.ts`): `index(roots)` returns every binding of every v1 view and `holderOf(binding).owner` its custom element. Aurelia 1 facts (checked 2026-12-07 in `e2e/fixtures/aurelia1-app/node_modules/aurelia-binding/dist/native-modules/aurelia-binding.js`): `Listener` keeps `targetEvent`, `delegationStrategy`, `sourceExpression`, `target` (`:5225-5235`); `Listener.prototype.handleEvent` (`:5249`) calls `callSource` (`:5237`); the direct path (`:3258`) and the delegate path (`DelegateHandlerEntry.prototype.handleEvent`, `:3302-3315`) both call the listener's `handleEvent`; `Call.prototype.callSource` (`:5084`) belongs to `.call` bindings, not events.

## Decisions

**D1 Find by shape.** In the v1 branch of `ensurePatches`, while `events` is recorded or the profiler is on: among `v1Owners.index(v1Roots)` (the timeline's own `createV1BindingOwners()`), the first binding with own `targetEvent` and `delegationStrategy` whose prototype owns `handleEvent` and `callSource` gives the prototype; `handleEvent` is wrapped once with `wrapOnce`. No class names are matched. Without a listener yet it is tried again on the next tree change.

**D2 Wrapper.** Off: one flag check, then the original. On: `profiler.event(event.type, handler)` while profiling; then, while `events` is recorded, a row as `recordEvent` builds it, with `detail.handler` from `sourceExpression.toString()` (cut at 120 characters) and the component from `holderOf(binding)?.owner` named by `componentName` (one re-index on a miss; no owner, no component). A throw sets `detail.error` and is rethrown unchanged. `callSource` is not wrapped, so one dispatch gives one row.

**D3 Layers.** `V1_LAYERS` is removed from hook and panel: Aurelia 1 records `events`, `event-bus`, `navigation`, `errors`, `warnings` and shows the Events chip. The empty text is "Press Record, use the app, then press Stop. Events, messages and navigations show up here." on both versions.

**D4 Profiler names.** With D2, a v1 activity started by a DOM event is named `eventLabel(type, handler)` ("click → increment()"); "Activity" stays for v1 activities without an event, navigation or activation.

**D5 Fixture.** App Controls adds `<button class="delegate-btn" click.delegate="increment()">Increment (delegate)</button>`.

## Copy

No new extension text. The v1 empty text "Press Record, use the app, then press Stop. Messages, navigations and errors show up here." is removed. Fixture only: "Increment (delegate)".

## Risks

A listener created by a plugin outside any view has no owner and its row carries no component. The Performance track keeps no v1 Events spans until round 19 `aurelia1-performance-track`.
