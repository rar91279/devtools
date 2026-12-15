## Why

User request after round 44 (2026-12-14): "add other leftovers from backlog". The Project Owner decided per open row (backlog "Round 45", roadmap "Next: round 45"): the Data flow own-property row is built; the missing-row watch is recorded from this round's full suite; every other open row stays with its reason (auto-open DevTools: no Chrome API; npm helper: publishing stays out; Aurelia 1 leak flake: needs `chrome.debugger`; #151: measured below its bar) or is a manual checklist item (screen-reader pass, the Aurelia-tab click). #101 and Waiting 1 go to `jetbrains-open-fix`.

The Data flow row (backlog, round 34 `goes-to-inner-bindings` build): Data flow lists a component's own property only when a binding at the component's own level, a `@watch` or a getter reads it. A property read only inside a template-controller view (v2 `app`: `showSlow`, read only by `<slow-panel if.bind="showSlow">` inside `<section if.bind="!many">`) has no row, so its Goes to cannot show.

Roadmap feature id: `round-45-backlog` (roadmap "Next: round 45", item 3). Dependencies: none.

## What Changes

- `buildDataFlow` (`src/hook/reactivity.ts`) also collects the roots of bindings inside rendered template-controller views whose scope resolves to the component (the existing `readsThrough` walk over `renderedViews`, under `VIEW_CAP`), on Aurelia 2 and Aurelia 1, so such a property gets its row and its Goes to.
- The QA run records the missing-row watch (`failed-activation-row-devtools`, the v1 row waits in `e2e/helpers/row-wait.ts`) in the backlog; if it is silent, closing is proposed to the user.
- The backlog records the outcome of every round 45 decision.

Not built (user): Copy as Markdown, anything that publishes, auto-open DevTools, new permissions, `chrome.debugger`, new dependencies.

Aurelia 1: the Data flow row works on Aurelia 1 too (its template controllers are `liftsContent` behaviours; the same walk through `renderedViews`).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `reactivity-section`: Data flow lists own properties read only inside template-controller views.

## Impact

- `src/hook/reactivity.ts` (`buildDataFlow`); `build/hook.js` grows a little (bar 249,800 bytes); no pre-hook change.
- Tests: `tests/reactivity*.spec.ts` (unit on v1 and v2 controller shapes); e2e `reactivity` / data-flow specs on both fixtures; the e2e that count Data flow rows (re-grep "Data flow" and "rows" in `e2e/tests`).
- Docs: guide Data flow section (the limit goes), Antora page, `docs/team/backlog.md`.
