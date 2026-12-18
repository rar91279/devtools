## Why

Recent updates and the tree's count badge say which binding wrote ("text ← count") and, since round 57, what caused it, but not what it wrote. "Did the value change, or did the binding write the same thing again?" is the next question when a component updates too often, and today it needs a breakpoint. Backlog "Post-RC1", parity research 2026-12-17 gap 7: old → new value per update in Recent updates and the tree badge. Picked because it completes the update-causes work of rounds 57 and 58 and needs no user decision.

Feature id: parity gap 7, `update-values` (extends `component-update-highlighting`). Dependencies: none (independent of `round-58-leftovers` and `exclude-rules`).

## What Changes

- While Track updates is on, the hook keeps with each recorded update the value the binding wrote and the value the same binding wrote before it (if it wrote since tracking started). Values are kept cheaply at write time (primitives as they are, objects through a weak reference) and turned into short previews only when read.
- Recent updates read "text ← count  3 → 4" (or "text ← count  4" when the earlier value is not known); the Elements and Sources panes show the same.
- The tree count badge title reads "Updated 4 times. Last: text ← count (3 → 4)".
- Values shown in the inspector stay unmasked, like every value the panel shows (the Hide values setting covers files, clipboard and agent tools).

Aurelia 1: Aurelia 1 bindings write through the same wrapped `updateTarget(value)`; both fixtures are covered.

## Capabilities

### Modified Capabilities
- `component-update-highlighting`: recent updates and `update-counts` `last` carry value previews.
- `component-tree-ui`: the count badge title names the values.

## Impact

- `src/hook/updates.ts` (`wrapUpdateTarget`, `onUpdate`, `recent`, `describe`, the `update-counts` emit), `src/shared/types.ts` (`RecentUpdate.value?`, `RecentUpdate.previous?`).
- `src/sidebar/components/inspector-view.ts|html`, the component tree badge title (`component-tree` view model in `src/sidebar/components/`), `src/sidebar/styles/inspector.css`.
- Docs: guide "Recent updates" and Components badge text, Antora pages, specs.
- No new dependency, permission or manifest entry; no pre-hook byte.
