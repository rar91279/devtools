# Design

## Context

HEAD `d2340510` (names binding, lines not). `src/hook/install.ts` `getStoredController` (:106) is the one controller-by-id path: `getControllerByInstanceId` (:117), the overlay, the property watchers and `createConsoleRefs` (:353, `getController`) go through it. `findByViewModel` (:360-366) walks `instanceRegistry.keys()` through `getControllerByInstanceId`. `leaks.ts` `createLeakCheck` (:116) keeps `step` (`off`, `first-trip`, `second-trip`), `removedIds()` (:477) reads its records, `next` (:482) enters the second trip, `finish` (:490) and `cancel` end it through `end` (:324), and `collectGarbage` (:502) runs between. `leakCheck` is created at `install.ts` :490, after `getStoredController` is defined. `.deref()` calls in `src/hook` (type members excluded): `install.ts` finalizer (:78) and `getStoredController` (:109); `leaks.ts` :365, :383, :384, :432, :526 (the check's own records); `message-log.ts` :82 (payloads); `timeline.ts` :550 (row targets); `updates.ts` :112 (bindings).

## Decisions

**D1 Held-out ids.** `createLeakCheck` gains `isHeldOut(id: string): boolean`: `false` unless `step === 'second-trip'`, then `heldOut.has(id)`, where `heldOut` is a `Set` of the records' `componentId`s built once in `next` and set to `null` in `end`. Outside the second trip the cost is one string compare.

**D2 One guard.** `getStoredController(instanceId)` returns `null` before it touches the registry entry when `leakCheck?.isHeldOut(instanceId)`. `leakCheck` is a `let` read at call time (late-bound), so the install order does not change. The registry entry is not deleted (the component may still be alive and cached after the check).

**D3 Inspector.** A held-out component reads as `null`, which the inspector already shows as detached; no new state or text.

**D4 Site list test.** `tests/hook-weakref-sites.spec.ts` reads every `src/hook/**/*.ts` file as text, finds `.deref(` calls (not `deref():` type members) and names each by `file:enclosing function` (the nearest `function name`, `name(` method or `const name =` above it). It compares the set with an allowlist in the test, each entry with one reason ("the check's own records", "a payload, not a component", "a DOM target", "a binding", "the one guarded controller path", "finalizer cleanup"). A new site, or a removed one, fails with the file and function named. The first task records the list on the tree.

**D5 Non-goals.** No ESLint rule (a syntax rule cannot tell a controller read from a payload or binding read); no change to classification, rounds or `LEAK_FINISH`; nothing changes outside the second trip.

Recorded default (user "proceed", 2026-12-11): during the second trip the inspector, overlay and Console references treat removed components as gone.

## Risks / Trade-offs

- [A path needs a removed controller during the second trip] None is known: the check reads its own records, not `getStoredController`. The full leak-check e2e on both fixtures and the cached-panel case are the check.
- [A held-out id that is a cached component shown again during the check] It reads as detached until the check ends; the existing `install.ts:143` `shortcut:` already accepts a one-check gap for cached components.

## Results

Built in 4e1d41d8 (site list), 768e48a7 (guard), 8f6745e8 (e2e).

**Deviation from D1.** `heldOut` is not built once in `next`: the ids removed during the second trip are the ones the check classifies, and a set built at `next` would miss them. `createLeakCheck` keeps one `removed` set of ids, filled where a record is made and cleared in `end`; `removedIds()` reads it and `isHeldOut(id)` is `step === 'second-trip' && removed.has(id)`.

**D4 site list on the tree** (11 calls, found through the TypeScript syntax tree, not a text scan): `install.ts:install` (finalizer cleanup), `install.ts:getStoredController` (the one guarded controller path), `leaks.ts:reasonsOf`, `leaks.ts:candidates` x2, `leaks.ts:classify` x2, `leaks.ts:log` (the check's own records), `message-log.ts:live` (a payload), `timeline.ts:target` (a DOM target), `updates.ts:liveOf` (a binding).

**E2E.** "does not report a route component that was inspected and had a value expanded" now runs on both fixtures (the Aurelia 1 `user-detail` keeps its loaded `user` so it has a value to expand) and keeps the removed component selected on the Components tab while the second trip removes it. It also passes on a build without the guard: within one task a `deref()` keeps its target only until the job ends, so the reads never outlived the check's collection in practice. The test is a regression guard; the unit tests are the ones that fail without the guard. Aurelia 1 specs ran three times, all passed.

**Measurements** (2026-12-11, real DevTools, headless, HOOK_MEASURE=1, 500 clicks, median of 7, ms; A = 11f27966 hook, B = this change; three interleaved pairs, A1 B1 A2 B2 A3 B3):

| Fixture | Mode | A1 | B1 | A2 | B2 | A3 | B3 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Aurelia 2 | idle | 2.6 | 5.2 | 5.1 | 4.8 | 4.9 | 5.8 |
| Aurelia 2 | Timeline | 8.3 | 7.4 | 8.3 | 8.7 | 8.9 | 10.1 |
| Aurelia 2 | Profiler | 5.0 | 5.0 | 5.0 | 5.4 | 5.0 | 5.9 |
| Aurelia 1 | idle | 2.9 | 3.4 | 3.1 | 3.5 | 3.4 | 3.3 |
| Aurelia 1 | Timeline | 6.2 | 7.7 | 7.7 | 7.3 | 6.7 | 6.8 |
| Aurelia 1 | Profiler | 3.4 | 3.4 | 3.3 | 3.5 | 3.8 | 3.2 |

No direction holds across the pairs; the guard is not on any recording path (one string compare per controller lookup by id, only in the second trip a `Set` lookup). Check for leaks, route round trip test duration, median of 7 (end to end, includes navigation and the collection): Aurelia 2 A 2540, B 2632; Aurelia 1 A 2541, B 2620; every run reported no leak. The ~90 ms gap is within the spread of single sessions (A 2365-2708, B 2570-2802) and was measured in one A then B session. The pre-hook is unchanged (3.75 kB).
