# Design

## Context

HEAD `f4d8913` (names binding, lines not). The v1 parts of `timeline.ts`:

- `isV1Listener` (:106-110); the v1 owner index `v1Owners`, `indexV1`, `v1Misses`, `forgetV1Misses` (:142-152) and `v1OwnerOf` (:215-223); `spanEvent`'s v1 flag (:262-276); `eventWrapper(v1)` (:391-407) and `patchV1Events` (:419-); the v1 lifecycle wraps with `V1_CONTROLLER_HOOKS` and the `patched.v1Lifecycle`/`v1Events` flags (:142).
- `recordV1Navigation` (:317-343) with `v1Navigating`/`v1Navigation` (:162-163); the publish routing for `router:navigation:*` (:357-358).
- The history tap `patchHistory` (:556-580) listens to `popstate` (capture) and holds rows one task (`historyRows`, `flushHistory`); the note at :323 says Back's `popstate` can reach the hook after the router finished handling it.
- `router-v1.ts` `v1NavigationEvent` (:146-163) sets `trigger: null`; `pushNavigation` and `spanNavigation` read `event.trigger` / `detail.trigger` as on v2 (`pending.trigger`, :283-301).

## Decisions

**D1 Move.** `createV1Timeline(ctx)` in `src/hook/v1-timeline.ts` gets one context object from `createTimeline`: `deps`, `rec`/`flags`, `push`, `pushNavigation`, `spanNavigation`, `spanEvent`, `recordEvent`, `patches` and the profiler/track handles it needs; it returns `{ ownerOf, patchEvents, patchLifecycle, recordNavigation, onHistory, onTreeChanged, reset }` (names binding for the call sites, the list may shrink). `timeline.ts` keeps the version switch and calls these; no exported name or type of `timeline.ts` changes. The move commit changes no test and no behaviour; task 1 runs every Timeline and v1 spec file before and after with identical counts.

**D2 Trigger.** The history tap reports `popstate` and `hashchange` to the v1 module (`onHistory(kind)`), which stamps `lastPopAt` with the current navigation counter window: a pop seen from the task before `processing` until the navigation's `success`, `canceled` or `error` marks that navigation "back or forward" (this covers the pop arriving before or after `processing`, the :323 note). Every other v1 navigation is "link or code" (ASK USER default). `v1NavigationEvent(kind, args, trigger)` sets `trigger`; Timeline rows, the Performance track entry and Router History read it as on Aurelia 2. A `hashchange` listener is added only next to the existing `popstate` one, while the navigation layer patches are on.

**D3 Reproduce first.** Before D2, a unit with fake timers checks both orders (pop before and after `processing`) and an e2e on the v1 fixture prints the order Chrome delivers for a Back, so D2's window is set from what was seen.

## ASK USER (recorded default)

- "back or forward" for a v1 navigation with a `popstate` or `hashchange` in its window; everything else "link or code". Default: yes.

## Measurement

Perf-sensitive (the busiest v1 hook path moves). Measure v1 idle and v1 Timeline recording cost (500 counter clicks, panel open, median of 7, two runs, `qa-rc1.md` method) on the start commit, after the move and after D2; all within run noise of the round 24 QA numbers (v1 idle 4.3-8.1 ms, Timeline 7.1-8.8 ms).

## Risks

- A code move of the busiest v1 path: D1 is its own commit with unchanged tests and a measurement; D2 is a separate commit.
- `popstate` fired by app code (`history.back()` from a button) reads "back or forward", which is what happened.

## Outcome (build)

- D3 first: an e2e log on the v1 fixture (link click, then Back) gave `processing`, `success`, `complete`, then `popstate`, all in one task. aurelia-history-browser's own `popstate` listener runs before the hook's capture listener and the whole navigation settles in the microtasks between the two listeners. So no window around `processing` can see Back's `popstate`, and D2 was not built.
- D2 as built: aurelia-router sets `isNavigatingBack` / `isNavigatingForward` (from its `NavigationTracker` in `history.state`, which works for pushState and hash routing) before it publishes `processing`, and clears them before the outcome. `router-v1.ts` reads them at `processing` and keeps the trigger per instruction in a WeakMap: `popstate` for Back or Forward, `null` for `isNavigatingFirst` / `isNavigatingRefresh`, else `api`. The panel already maps `popstate` to "back or forward" and `api` to "link or code". `v1NavigationEvent` keeps its signature, so the Timeline, the Performance track and Router History all get it. No `hashchange` listener and no new listener at all.
- D1: `createV1Timeline(ctx)` takes `deps`, `rec`, `track`, `push`, `pushNavigation`, `spanNavigation`, `spanLifecycle`, `eventWrapper` and `onNavigationRow`, and returns `patchEvents`, `patchLifecycle`, `patchHistory`, `recordNavigation`, `forgetMisses` and `startRecording`. `eventWrapper` now takes the owner lookup instead of a v1 flag.
