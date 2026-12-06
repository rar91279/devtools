# Design

## Context

`memory.ts` and `leaks.ts` filter app records to `version === 2`. v1 records come from `v1.ts`, which walks v1 controllers from the app root (`aurelia.root`, `view.controllers`, `ViewSlot.children`). v1 `aurelia-event-aggregator` keeps `eventLookup` (channel → handler array) and `messageHandlers` (class handlers); `BindingSignaler` keeps `signals` (name → binding array). v1 views know `isBound` and `bindings`.

## Decisions

**D1 Counts.** One walk of every v1 app's bound controller tree:
- Components on the page: bound controllers whose `behavior` is a custom element (`behavior.elementName`).
- Views: bound views of template controllers (`if`, `else`, `repeat`, `with`, `compose`) found in `ViewSlot.children`.
- Bindings: `view.bindings.length` summed over bound views (component views and template controller views).
- Message subscribers: sum of `eventLookup[*].length` plus `messageHandlers.length` of the app's `EventAggregator` (found by shape in the root container, as Messaging does).
- Signal subscribers: sum of `signals[*].length` of the `BindingSignaler` if one was created (else 0; counting creates nothing).
DOM nodes, listeners and page memory are unchanged.

**D2 Weak tracking.** While armed, wrap the v1 `Controller.prototype.unbind` (found as in `aurelia1-profiler` D1): for custom element controllers record `WeakRef(controller)`, `WeakRef(host)`, name, id, time; v1 has no disposed state, so "removed" means unbound. Restore at the end of the check if still ours.

**D3 Kept for reuse.** At Check, after GC, a removed component that is alive is "kept" when its view is still held by a bound `If`/`Else` view model (`view` field, `cache` on) or by a router view port's cached `controller` (`viewPortInstructions` of the current instruction, `activationStrategy` `no-change`/`invoke-lifecycle`). Found by one walk of the live tree.

**D4 Reasons.** Window/document listener, interval, event aggregator subscription (from `subscribe` while the component's hook is on the owner stack) and bindings still bound (`view.bindings[*].isBound`) as on v2. Signal reasons: v1 `BindingSignaler.signals` still holding a binding of the component.

**D5 Panel.** `MemoryTab` drops `showV1Line` and `V1_LINE`; "Check for leaks" renders on both versions.

## Copy

Unchanged from round 11 (step texts, results, reasons, "Kept for reuse by Aurelia (<n>)", footer). Removed: "Component counts and the leak check need Aurelia 2."

## Risks

v1 `If` caching and router view reuse differ by plugin version; a missed case shows a kept component as a leak, which the "No reason found" line and the user guide's v1 note cover. Fixture versions are pinned.

## As built

- D1: a view counts as a template view when it is a bound ViewSlot view without its own `controller` (routed and composed views have one and count as their component). A v1 record without a root controller still gives `null` rows.
- D2: the check wraps all four `Controller.prototype` methods (`bind`, `attached`, `detached`, `unbind`) for the owner stack, not only `unbind`, because v1 calls the view model's hooks from them. Router hooks (`activate`) run before the controller exists and are not on the owner stack.
- D3: the router case needs no own code. A component the router reuses (`no-change`, `invoke-lifecycle`) is never unbound, so it is never removed; the current view ports are reached by the live walk through `router-view`'s ViewSlot. Only a bound `if`/`else` holding its hidden `view` adds anything.
- 4.2: the v1 Memory e2e uses Add User for "+1"; opening User 1 replaces `home-page` with `user-detail`, which is no change.
