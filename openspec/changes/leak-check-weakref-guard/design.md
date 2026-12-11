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

(filled by the build)
