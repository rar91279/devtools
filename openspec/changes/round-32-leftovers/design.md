# Design

## Context

HEAD `f854b500` (names binding, lines as read on `25bbcee5`; no file under `src`, `e2e` or `tests` changed since).

Leak check: the guard holds a removed component out only through `getStoredController` (`install.ts:109-115`, `leaks.ts` `isHeldOut` :485). The removed set is filled when a record is made (`leaks.ts:176`). Stored debug values of a removed component are dropped only when the panel asks for a collection: `collectLeakGarbage` (`install.ts:565`) calls `dropRemovedValues` (`install.ts:148-152`), which calls `dropDeadRoots` (`debug-values.ts:130-131`). An expansion reads `debugValueLookup` by debug id (`expandId`, `debug-values.ts:84`) without passing `getStoredController`. The panel runs at most `LEAK_GC_ROUNDS = 5` allocation rounds (`sidebar-debug-host.ts:173`), then `LEAK_FINISH` with `queryObjects` and `$0` (:171). The failing case is `leak-check-devtools.spec.ts:157`.

Store picker: after a reload `onPageNavigated` keeps the chosen store as `wantedStore` (`store-tab.ts:612-630`) and sets `retriesLeft = NAVIGATION_RETRIES`. `refresh` asks for it (:550); on an error it falls back to the default store at once and sets `wantedStore = null` once the fallback answers `ok` (:551-557). The hook answers `No store named "cart"` while `discover` (`store.ts:139-152`) does not list it yet. A read made before the page registered `cart`, while `default` exists, therefore lands on `default` for good.

## Decisions

**D1 Diagnosis first (a).** Run `leak-check-devtools.spec.ts:157` with `--repeat-each=20` alone, the page's CPU throttled 4x through CDP `Emulation.setCPUThrottlingRate` from the test. On a failure take a heap snapshot (CDP `HeapProfiler.takeHeapSnapshot` on the page target, from the test) and record the retainer path of each reported `UserDetail` under Results. Test-only CDP; nothing in `src` changes for it.

**D2 Fix by finding (a).**
- (i) A stored value re-created past `dropRemovedValues`: during the second trip, `readRoot` and `expandId` consult `leakCheck.isHeldOut` on the root's component id and answer "value gone". Expected finding; the delta spec names it.
- (ii) `$0` holds the host: the classifier already takes `selected`; the result reports the reason "selected in Elements" instead of a leak without reason.
- (iii) Another hook or panel holder: route it through `getStoredController` or a `WeakRef` and add it to the `hook-weakref-sites` list with its reason.
- (iv) No retainer path: Chrome frees the components only in a memory-reducing collection, the known Aurelia 1 limit. No product fix without `chrome.debugger`. The e2e presses **Start again** once when the first result lists removed components with "No reason the extension can see", and the guide's Known limitations sentence stops saying it is rare under load and names both versions (recorded default, user 2026-12-11).
If (ii)-(iv) is the finding, the delta spec is replaced by that finding's requirement before the item's last commit.

**D3 Store picker (b).** In `refresh`, while `retriesLeft > 0`, an unknown wanted store keeps `wantedStore`, shows the default store's snapshot meanwhile, and lets the normal navigation retry ask again. `wantedStore` is dropped only when the retries run out (the store really is gone). The e2e logs the hook's store list on the failing read to confirm `cart` is missing from `discover` at that moment; if it is not missing, the cause is recorded here and the fix follows the log. Recorded default (user 2026-12-11): the picker shows the default store until the chosen store appears.

**D4 Watch (c).** No code. navigation-recovery "Select parent in the Elements pane" stays in the round 33 full suite.

**D5 Cap.** If (a) turns out to be L, its fix moves to round 34 item 0 and (a) closes with the diagnosis.

## Risks / Trade-offs

- [4x throttling may not reproduce full-suite load] Then also run the leak specs in a 4-worker parallel run; if neither reproduces, (a) records that and the e2e keeps the round 32 shape.
- [The cause is (iv)] No product fix exists; the guide and the e2e follow the guide's own advice.
- [Default store shown for a moment after a reload] Up to the navigation retries; the chosen store replaces it once registered.

## Results

To be filled by the build: the retainer finding, the leak specs 20/20 under throttling on both fixtures (v1 three times), `store-keep-devtools` 20/20 alone and once in a parallel run, and recording cost before and after (interleaved pairs) if hook code changes.
