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
