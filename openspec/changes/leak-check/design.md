# Design

## Context

Facts (`profiler-rethink.md` §6.1, spike S1 in `architecture.md` §17.6): `WeakRef.deref()` in a later task after a full GC is reliable; `queryObjects(fn)` from `inspectedWindow.eval` runs `CollectAllAvailableGarbage` first, prints one `Array(0)` to the Console and does not switch panels. Controller `state` has public `deactivated` and `disposed` bits and `Controller.prototype.dispose` is public. `if` caches its view by default; the router may reuse components. First visits grow counts legitimately (route contexts and their subscriptions), so only the second round trip counts. Objects logged to the Console or selected in Elements stay alive.

## Flow

```
Check for leaks
1  Go to the page you want to start from, for example Home. Then press Start.            [Start]
2  Now open the view you want to check and come back to where you started. This first
   round trip fills Aurelia's caches, so it does not count. Press Next when you are back. [Next] [Cancel]
3  Do the same round trip once more, then press Check.                                    [Check] [Cancel]
   Collecting garbage and counting…
```

## Decisions

**D1 Arming.** `startLeakCheck()` arms the hook: the `deactivate` wrapper and a new `dispose` wrapper on the same `Controller` prototype record, for custom elements, `{ ref: WeakRef(controller), host: WeakRef(host), name, componentId, at, disposed }`; the view-model hook wrappers of item 1 are installed (without recording spans) so the owner stack names the running hook. Wrappers for `EventTarget.prototype.addEventListener/removeEventListener` (doing nothing unless `this` is `window` or `document`), `setInterval`/`clearInterval`, the app event aggregators' `subscribe` (prototype found through the `IEventAggregator` instance; the returned disposable's `dispose` is wrapped) and `ISignaler.addSignalListener/removeSignalListener` record `{ owner: { componentId, name, hook }, … }` for calls made while the stack is not empty. No strong reference is kept to a controller, host or view model; listener functions are held only while registered (as the page itself holds them).

**D2 Steps.** `startLeakCheck` → step `first-trip`; `nextLeakCheck()` takes counts (`getMemoryCounts`) and marks the start of the second trip → `second-trip`; `finishLeakCheck(gc)` → `checking` → `done` with a `LeakReport`. `cancelLeakCheck()` and the DevTools-closed message restore every wrapper (only where still ours) and drop all records. Only controllers that deactivated during the second trip and are not active again count.

**D3 Garbage collection.** The panel's Check eval string runs `queryObjects(function AureliaDevtoolsGc() {})` when `typeof queryObjects === 'function'` and then calls `finishLeakCheck(true)`, else `finishLeakCheck(false)`. The hook derefs the records in that call (a later task than the GC).

**D4 Classification.** A record whose `ref.deref()` is `undefined` is freed. A live record that is disposed (our `dispose` wrapper ran or `state & 0b100000`) is **still in memory** (`gc: 'full'`: "after garbage collection"; `gc: 'none'`: "<n> s after removal"). A live record that is deactivated but not disposed is **kept for reuse by Aurelia**. Leaked records are grouped by component name with a count.

**D5 Reasons** for a leaked component, in this order, all that apply:
- a window/document listener whose owner is this component and that is still registered: `Still listening on window for "resize" (added in attached())`;
- a message subscription by it that was never disposed: `Message subscription to "user:changed" was not disposed (added in binding())`;
- an interval started by it still running: `Interval still running (started in attached())`;
- a signal listener added by it still registered: `Still listening to signal "refresh" (added in bound())`;
- its bindings still bound: `<n> bindings are still bound`;
- none of these: `No reason found. Something else still refers to it; use Chrome's Memory panel to find what.`
"(added in <hook>())" is left out when the owner was not a wrapped hook (constructor, arrow-field hook).

**D6 Growth.** Counts at Next against counts at Check; only measures that grew: `Message subscribers: 9 → 10 on the second round trip.`

**D7 Results.** Nothing found: `No leaks found. Everything the second round trip removed was freed.` Found: heading `<n> removed components are still in memory` (singular "1 removed component is still in memory"), one row per name: `leaky-panel ×1 · removed 12 s ago · still in memory after garbage collection`, reasons underneath as a list; row buttons "Open in Sources" (component class) and "Log to console" (title "Logging keeps the component in memory until you clear the Console."). Then the growth lines. Then a disclosure button `Kept for reuse by Aurelia (<n>)`, collapsed, with the text `These are expected: cached if views and reused route components.` and the names. Always last: `Objects you logged to the Console or selected in Elements stay in memory until you clear the Console or select another element.` A button "Start again" returns to step 1.

**D8 Fallback without GC.** When `queryObjects` is missing, step 3 reads `The extension cannot run garbage collection here. Press Collect garbage (trash can icon) in Chrome's Memory panel, then press Check.` and rows read `still in memory <n> s after removal`.

**D9 Placement.** "Check for leaks" at the right end of the Memory toolbar; the guide replaces the table while it runs (the table comes back after "Start again" or Cancel). Not rendered on Aurelia 1. Focus moves to each step's heading; the step is announced ("Step 2 of 3").

**D10 Fixture.** With `?leak`, Home shows a button "Toggle leaky panel" and `<leaky-panel if="value.bind: showLeaky; cache: false">`. `leaky-panel` adds `window.addEventListener('resize', this.onResize)` in `attached()` (bound arrow kept on the instance) and `resolve(IEventAggregator).subscribe('leaky:ping', …)` in `binding()`, and removes neither. Without `?leak` nothing changes. The e2e round trip is pressing the toggle twice.

## Copy

All strings in D5, D7 and D8, plus: "Check for leaks", "Start", "Next", "Check", "Cancel", "Start again", "Step <n> of 3", "Collecting garbage and counting…".

## Aurelia 1 and 2

Aurelia 2 only; Aurelia 1 is round 12.

## Risks

- `EventTarget.prototype.addEventListener` is hot: installed only while a check is armed, one identity check per call.
- DevTools references keep components alive: the footer says so; `$0` and Console references are not cleared by us.
- A component freed late (pending promise) may show as still in memory; the copy says "after garbage collection", and a second Check after a few seconds is possible with "Start again".

## Implementation notes

- **Kept or leaked by reachability, not by disposal.** In Aurelia 2 rc.2 `if` with `cache: false` drops the old view when it shows the next one and never calls `dispose()` on it, so the leaky fixture's panel is deactivated, not disposed. A live record is therefore leaked when it is disposed or when no controller of the app reaches it any more (walking `children` and the views of template controllers, active or not), and kept for reuse when it is still reached that way. The cached `if` view and a route round trip on the fixture report no leak.
- **One eval for Check.** The Check eval string runs `queryObjects` and then `finishLeakCheck(gc, listeners)` in the same eval; the hook dereferences the records only after the collection. The real-DevTools e2e confirms the freed components are gone.
- **Wrapper targets.** Listener wrappers go on the method owners of `window.addEventListener` and `document.addEventListener` (one `EventTarget.prototype` in Chrome). `once` and `signal` listeners are not tracked, since they go away without `removeEventListener`. The hooks are wrapped through `Controller.$el` for new components and on every controller the app reaches at Start.
- **After the check.** The hook keeps, per leaked name, the component class and weak references to the view models, so "Open in Sources" and "Log to console" work on the results; Start and Cancel drop them. Disposed controllers clear their view model, so the view model reference is taken at deactivation.
- **Guide controls.** Step 1 also has Cancel, the results have "Close" to bring the table back, and Take snapshot, Clear and Check for leaks are disabled while the guide is shown. A hook error shows "Could not check: <error>" with Start again.
- **Hook-level e2e.** `e2e/tests/leak-check-hook.spec.ts` runs the hook calls with a CDP `HeapProfiler.collectGarbage` and covers the route round trip.
