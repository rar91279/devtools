# Design

## Context

HEAD `b44a013` (names binding, lines not).

- `property-watch.ts`: `observerOf(controller, prop)` reads `observersOf(controller)[prop]` (`v1.ts`: `vm.$observers` on v2, `vm.__observers__` on v1); entries live in `components: Map<instanceId, Map<prop, WatchEntry>>`; `subscribe` uses `listen(controller, observer, cb)`, logs `<component>.<prop>:` and calls `onChange` for the Timeline Change row; `annotate` sets `watchable`/`watchReason`/`watch` on depth-0 rows only; `dropComponent` releases on detach.
- `property-list.ts` `canWatch` and the W/B keys work on rows with `watchable === true`; nested rows never have it.
- Both fixtures: `toggled-panel` binds `${selectedUser.name}`, so `selectedUser` (on the view-model) and `name` (on the user object) both have observers once rendered.
- Round 24 `watched-changes-timeline`: the Change row title is `<component>.<property>`.

## Decisions

**D1 Path key.** `setPropertyWatch(instanceId, path: string[], state)`; a one-segment path is today's call (the hook accepts a string as `[prop]` so old callers keep working). The entry map key is `path.join('\u0000')`; labels use `path.join('.')`. `PropertyWatchState` is unchanged; `Property.watch` stays per row. Map entries, Set items and array indexes are not watchable (non-goal).

**D2 Resolve once.** The hook walks the path from the view-model (`property-path.ts`'s walk, no Map/Set steps) to the holder of the last key, reads `observersOf(holder)[last]` (an object-taking variant of `observersOf` in `v1.ts`) and subscribes with `listen`. No observer: `{ error: '<path> is not observed yet' }`, nothing created.

**D3 Parent replaced.** For each parent step that has its own observer on its holder, the entry subscribes one listener; when it reports a value that is not the object resolved in D2, the entry releases all its listeners and the hook calls `onStop(instanceId, path, reason)`; the panel announces "Stopped the watch on <path>: <first replaced segment> was replaced." in the live region the detached message uses and clears the row's badge. The watch never re-resolves onto the new object.

**D4 Nested rows.** `expandDebugValue` results pass through `annotate` with their path when the root is a component: a nested row whose holder has a subscribable observer for its key gets `watchable: true` and its `watch` state; others `watchable: false` with the not-observed reason. Computed rows get `watchable` from `observersOf(vm)[getter]` (Aurelia 2 observed getters, Aurelia 1 `@computedFrom` when aurelia-binding stored the observer) and the same W/B items.

**D5 Counts and Timeline.** The inspector's "N watched" counts entries of every depth. The Change row title is `<component>.<path>`; the console label `<component>.<path>:`. Strong references: entries hold the holder object only through the listener closure the observer already holds; `dropComponent` releases them as today.

## ASK USER (recorded default)

- A nested watch stays on the object it was set on and stops with a message when a parent is replaced, instead of following the new object. Default: yes (user, 2026-12-08).

## Measurement

The recording-cost run (500 counter clicks, median of 7, two runs) with one nested watch on, first on the starting commit with a top-level watch and then on the item's last commit with the nested one; within run noise (the listener runs only on that property's changes).

## Risks

- The watch key changes from a name to a path in a shared type; the round 24 Change row and the "N watched" count are covered by tests before the change.
- A parent without its own observer cannot report a replacement; the watch then stays on the old object silently. The design accepts it (the binding that reads the path observes each step, so in practice a bound path has observers on each parent).
