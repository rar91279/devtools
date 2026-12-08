## Why

While the panel is open, every DOM mutation burst in the inspected app costs up to three full controller walks: the tree observer's `recollect` builds a full `ComponentNode` tree only to read its ids, then `timeline.onTreeChanged` (`patchEvents`) and `updates.onTreeChanged` (`patch`) each walk every controller again. The Components tab then re-reads the whole tree even while another tab is shown, its pending ticker keeps running, and the Timeline scrolls and counts new rows while hidden. Audit F7 and F11 (`docs/team/audit-perf-memory.md`); the user prefers performance and memory over idiomatic style.

Roadmap feature id: `tree-change-cost` (roadmap "Next: round 23", item 1; backlog #142, #146). Dependencies: none (first item of the round; its measurement is the base the later items see).

## What Changes

- Hook: a new `collectIds(roots, getId)` in `tree.ts` walks controllers for ids, shadow roots and promise branches only; `recollect` uses it. `tree-changed` hands the added ids to the Timeline and Track updates patches, which then look only at the added controllers' bindings. A full walk stays on activation, on `au-started` and when a layer or Track updates is turned on.
- Panel: `syncTabActivity` tells every mounted tab whether it is active. The Components tab, while inactive or while the panel is hidden, marks the tree dirty on `tree-changed` instead of reading it, reads it once on activation, and stops its pending ticker. The Timeline, while inactive, keeps adding rows to its buffer but does no scroll, "Show n new" count or selection work, and scrolls once when shown.
- No visible change for the user beyond the tab being current when shown.

## v1 behaviour

Aurelia 1 keeps `collectV1` (already ids only) and its own patch paths; the panel changes apply to both versions.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-tree`: ADDED "One walk per tree change".
- `component-tree-ui`: MODIFIED "Tree follows page changes without manual refresh" (inactive tab defers the read).
- `timeline-tab-ui`: ADDED "Hidden Timeline keeps rows without scrolling".

## Impact

`src/hook/tree.ts`, `src/hook/install.ts`, `src/hook/timeline.ts`, `src/hook/updates.ts` (and `binding-owners.ts` if the owner index needs an incremental add), `src/panel/panel-app.ts`, `src/panel/tabs/components-tab.ts`, `src/panel/tabs/timeline-tab.ts`; their unit tests; one e2e case. No new type in `src/shared/types.ts`, no permission, no dependency, no pre-hook bytes.
