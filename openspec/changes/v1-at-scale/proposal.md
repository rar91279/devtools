## Why

Every large-tree, churn and soak check runs on Aurelia 2 only: the v1 fixture has no `?many`, `?stress` or `?soak` page. On Aurelia 1 every tree change re-indexes every binding of the app while Track updates is on or the Profiler records (`collectV1` returns no controllers, so `bindingsToPatch` calls the full `v1Owners.index`); round 23 `tree-change-cost` removed that walk for Aurelia 2 only and measured on Aurelia 2 only. Read from the code, rows a plain `repeat` adds on Aurelia 1 (no controller) cause no tree change, so their bindings are never indexed and Track updates does not count their later updates. The round 25 notes row "start page's router hooks under Reload and profile" is unit-only because the v1 start page has no router hook.

Roadmap feature id: `v1-at-scale` (roadmap "Next: round 33", item 1). Dependencies: after item 0; before item 2 (`force-branches`), which runs on the rebuilt v1 fixture. Closes the round 25 notes row "start page's router hooks under Reload and profile".

## What Changes

- The v1 fixture gains `?many=<n>`, `?stress` and `?soak` pages with the v2 fixture's hint words, and `?starthook`, which gives the start page `home-page` a `canActivate` router hook.
- `tree-stress-devtools`, `tree-virtualisation-devtools`, `search-cost-devtools`, `hook-size` (tree read on `?many=1000`) and the opt-in `soak` gain an Aurelia 1 case; `reload-and-record-devtools` gains the v1 start-hook case.
- Measure first: the `tree-changed` handler time for a stress toggle with Track updates and Events on, v1 and v2 the same hour. Only if the v1 median is more than twice the v2 median and above 5 ms does Aurelia 1 get the added-only patch (`collectV1` returns the walked controllers; `bindingsToPatch` indexes only the added subtrees). Not built: the bar was not met (see design Results).
- A failing test first for rows added without a component. If it fails, a Track updates miss on Aurelia 1 re-indexes at once, at most once per task, so such rows count for their owner (built: the test failed).

No change on Aurelia 2. No change to what Track updates or the Timeline show beyond the counted rows.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-update-highlighting`: MODIFIED "Aurelia 1 update owner" (a binding with no known owner whose target is in the document re-indexes on the miss, at most once per task).

## Impact

`e2e/fixtures/aurelia1-app/src/app.js`, `app.html`, `main.js`, new `many-item`, `last-item` components and `soak.js`; `e2e/tests/tree-stress-devtools.spec.ts`, `tree-virtualisation-devtools.spec.ts`, `search-cost-devtools.spec.ts`, `hook-size.spec.ts`, `soak.spec.ts`, `reload-and-record-devtools.spec.ts`; by the measurement or the failing test `src/hook/tree.ts` (`collectV1`), `src/hook/v1-bindings.ts` (`createV1BindingOwners`), `src/hook/updates.ts` (`bindingsToPatch`), `tests/hook-updates*.spec.ts`; `docs/user-guide.md` only if counting changes. No permission, dependency, UI control or pre-hook byte.
