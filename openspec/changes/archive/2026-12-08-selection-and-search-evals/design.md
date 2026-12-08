# Design

## Context

HEAD `44e6b4e` (names binding, lines not). `devtools-shell.ts` selection apply: `startPropertyWatching({ componentKey, pollInterval })` then `watchSelected(componentKey)`; `watchSelected` awaits `watchComponent(id)`, and on `true` calls `stopPropertyWatching()`. `sidebar-debug-host.ts`: `startPropertyWatching` (snapshot eval, then `attachPropertyWatchers` eval, then a poll timer), `stopPropertyWatching` (`detachPropertyWatchers` eval), `getPropertySnapshot` (an eval string with its own `serialize`), `searchComponents(query)` (evals `getComponentTreeV2()` and filters in the page; Aurelia 1 branch `processTree(hook.getComponentTree())`). Hook: `property-watchers.ts` `serializePropertyValue`, `install.ts` `evaluateInComponentContext` (a `JSON.stringify` replacer for cycles, functions and elements), `sanitize.ts` `sanitizeForTransport`. `hooks.getComponentTree` stays: the v1 `adaptV1Tree` fallback in `install.ts` calls it. `component-search.ts|html`: `value.bind` plus `input.trigger="onSearchInput($event)"`. Architecture §4 contracts unchanged; one hook method added.

## Decisions

**D1 Watch first.** In the selection apply, call `watchSelected(componentKey)` only. `watchSelected` awaits `watchComponent(id)`; when it answers `false` and `this.watchedId === id` (the selection did not move during the await), it calls `startPropertyWatching({ componentKey: id, pollInterval: PROPERTY_POLL_MS })`. The initial values come from the selection read the shell already did; no extra snapshot eval on Aurelia 2. `clearSelection` keeps `stopPropertyWatching()`, which evals `detachPropertyWatchers` only when watchers were attached (a host flag).

**D2 One serializer.** `serializePropertyValue` returns `{ value: sanitizeForTransport(value), type }` for objects; the existing `type` words stay. `evaluateInComponentContext` uses `sanitizeForTransport` for objects and keeps its `[Function: name]` text for functions and `undefined`/`null` handling, so Evaluate output for the existing tests is unchanged (compare before and after). New hook method `getPropertySnapshot(componentKey): PropertySnapshot | null` built from `getComponentByKey` and `serializePropertyValue`; the host's eval calls it.

**D3 Debounced search.** `component-search.html`: `value.bind="searchQuery"`, no `input.trigger`. `component-search.ts`: `@observable searchQuery`; `searchQueryChanged()` starts a 150 ms timer that calls `runSearch()` (an empty query runs it at once, which makes no eval); `onSearchInput` goes; `detaching` clears the timer. 150 ms matches the panel's `SEARCH_DEBOUNCE_MS`. Built with a timer instead of `& debounce:150`: with the binding behaviour, Escape pressed before the pause finds `searchQuery` still empty, so clearing changes nothing and the pending update then runs the search anyway (found while building, unit "makes no search when the typed text is cleared before the pause").

**D4 Aurelia 1 search from the v1 tree.** `searchComponents` filters the tree `getComponentTreeV2()` returns for both versions; the `processTree(hook.getComponentTree())` branch goes. The hook's `getComponentTree` stays for its other caller.

## Measurement

Before and after, panel open in real DevTools, `chrome.devtools.inspectedWindow.eval` wrapped and counted in the panel target: (M1) evals per selection of a v2 component (expected before 4 or more, after 2); (M2) evals in the Elements pane for typing `user-c` at 50 ms per key (before 6, after 1); (M3) page time for one property change push of a 10 000-item array on the selected component (median of 7).

## Risks

- A selection moved during the `watchComponent` await: the existing `watchedId` guard covers it.
- Search e2e that wait on a fixed time: the first task reads `sidebar-search-devtools.spec.ts` and turns fixed waits into waits on results.
