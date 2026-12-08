# Design

## Context

Checked at `2780a0c` (round 19 archived).

- Leak check: the panel's Check (`SidebarDebugHost.finishLeakCheck`, `src/sidebar/sidebar-debug-host.ts`) calls the hook's `collectLeakGarbage()` up to `LEAK_GC_ROUNDS = 5` times while it returns more than 0, then runs `LEAK_FINISH`, which calls `queryObjects` once and `finishLeakCheck(gc, ...)`. `queryObjects` (the full collection) runs only in that last step, not between the allocation rounds. The failing run (round 19, round-18-leftovers full suite, 529/530) reported all three second-trip components (`about-page`, `user-detail`, the old `home-page`) alive; the spec alone passed 3 of 3 runs, and QA's full run passed. The v2 variant of the same test has never failed.
- `inspector-di-no-create`: unit tests spy on a mocked `container.get`. The v2 fixture's `di-modes` injects `RequestId` (`@transient`, `id = ++requests` in `e2e/fixtures/aurelia-app/src/services.ts`) directly and through `factory(RequestId)`; `requests` is module-local, so a page cannot see it today.
- v1 Services: `round-18-leftovers` D2 lists routed and containerless v1 components with app registrations. The v1 fixture's routed `plugin-demo` (`?plugins` URL, `pluginOn`) injects `NewInstance.of(ValidationController)`, which registers in its own container; whether Services classes `ValidationController` as an app registration (not `V1_FRAMEWORK_NAMES`) is not checked yet. `service-scope` (not routed) uses `NewInstance.of(ScopedCounter)`.
- Restore note: `components-tab.html:84` `<p if.bind="restoreNote" class="inspector-note" role="status">`; `components-tab.ts:329` announces the full match through `IAnnouncer`, `:330` sets `restoreNote` only. `e2e/tests/keep-selection-devtools.spec.ts:36` reads `.inspector-note` and expects `null` when there is no note.
- Profile file: `isSpan` (`src/panel/profile-file.ts:39`) checks `request.url`; `RequestInfo` has `status?: number` and `timing?: RequestTiming | 'hidden'` with `RequestTiming { connect, waitingForServer, download }` numbers.

## Decisions

**D1 Leak flake: reproduce, then fix where the cause is.** Reproduce first with the v1 test alone under load: `--repeat-each=10` with several workers, and once with CPU throttling (`Emulation.setCPUThrottlingRate` 4 on the page target in a local, uncommitted run). When it fails, read what keeps the three components alive (heap snapshot retainers through CDP in that local run, or the panel's own "Retaining path"). Then:
- (a) Our hook or panel holds them (a buffer, a Timeline or Profiler row, a WeakRef deref kept in one job): fix the holder; unit test that the holder lets go. A product fix: users saw the same false report.
- (b) Collection timing: the allocation rounds do not reach a full collection. Run `queryObjects` in each round before the count (the `COLLECT_GARBAGE` string the panel already has), keeping the 5-round cap and the early stop; update the leak-check delta ("Collection by allocation") and its unit test (`queryObjects` eval per round).
- (c) The test checks before aurelia-router has finished the last navigation (the old view is still being detached when Home is visible): the test waits for the v1 router to be idle (`!router.isNavigating` on the app's router, read through `app.evaluate`) before Next and Check; test-only.
- Not reproduced in three `--repeat-each=10` runs: no product change; the backlog note records the runs and stays "watch".
No retry annotation on the test: a retry would hide a false report users can also get.

**D2 DI no-create e2e (v2).** The fixture exports the count without a visible change: `(window as any).__fixtureRequestIds = () => requests` next to `RequestId` in `services.ts` (the fixture already sets `__fixtureServiceNames` in `main.ts`). The e2e (real DevTools, panel Components) selects `di-modes`, opens its Dependency injection section, reads the count, presses Refresh in the inspector three times (or reselects), and expects the count unchanged and the `RequestId` row to show no instance. Rebuild `dist` and `dist-prod` of the v2 fixture before e2e.

**D3 v1 routed services e2e.** Use `plugin-demo` on `http://localhost:4175/?plugins` (route `plugin-demo`) if its own container is listed in Services; else add `static inject = [NewInstance.of(ScopedCounter)]` (with its constructor parameter) to the routed `report-page` and use that, and check that `aurelia1-devtools.spec.ts` "Services shows the v1 registrations ..." and every v1 test that lists containers still pass. The e2e navigates to the routed page, opens Services (its container is listed under Root container), then selects the component in Components and activates Show in Services: the component's tree item is `aria-selected="true"`.

**D4 Restore note.** `continueRestore`'s not-found branch also calls `this.announcer.announce(note)`; the paragraph keeps `if.bind` and its class and loses `role="status"`, so it is read once by the shared live region and stays visible until the next selection. The e2e at `keep-selection-devtools.spec.ts:36` is unchanged. No text change.

**D5 Profile request fields.** `isSpan` also requires `request.status` undefined or a finite number, and `request.timing` undefined, `'hidden'`, or a record whose `connect`, `waitingForServer` and `download` are finite numbers. Such a file is refused with the existing "This file is not an Aurelia DevTools profile."; files saved by this extension always pass (they carry numbers).

## Outcome D1

Reproduced in 7 of about 350 runs. On a failing run the hook's weak references still found the components 1 s later and a CDP `HeapProfiler.collectGarbage` freed them all: no holder, collection timing (case b). The (b) remedy does not work: a page probe shows `queryObjects` does not free weak-reference targets. A 100 ms pause between rounds, old-generation allocations and a growing ballast were each measured (backlog "Flaky v1 leak check") and none removed the failure, so the product and the leak-check spec stay unchanged and the case is a known limit in `backlog.md`. D3 used `plugin-demo` (its container is listed); the `report-page` fallback was not needed. D2 changed `di-modes` to take `RequestId` through constructor injection, because `resolve()` fields leave no `inject` list for the Dependency injection section; the page text is unchanged.

## Copy

No new text. D4 announces the existing note text.

## Risks

- D1 (b) adds up to five full collections to Check; each `queryObjects` is tens of ms on the fixture. Acceptable for a button the user presses once per check; measure on the fixture and note it in the commit.
- D3 fallback touches a v1 fixture page; rebuild the v1 fixture and run the Aurelia 1 specs three times.
- D2 adds a `window` global to the v2 fixture only; screenshots do not show it.
