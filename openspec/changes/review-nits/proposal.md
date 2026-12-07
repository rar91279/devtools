## Why

Six nits of `code-review-rounds-13-14.md` are still in the code at HEAD (1, 2, 3, 6, 7, 9); one of them (2) costs O(rows) on every `mousemove` over a large `repeat`. And after every reload with a selection, the Components tab shows "Component was detached" for up to 5 s while the round 14 reload restore is still looking for the component, which is a wrong message. RC1 should not ship known review findings or a wrong notice.

Roadmap feature id: `review-nits` (roadmap "Next: round 22", item 3; architecture §28 R22-3; `closeout-round-22.md` #3-#9).

## What Changes

- Nit 1: `selectComponent` returns `void`; `selectParent` and `PanelApp.selectComponent` drop the vestigial result.
- Nit 2: `innermostTemplateController` loops lazily and stops at the first hit; the overlay skips it when the element under the pointer is unchanged.
- Nit 3: `reasonsOf` collects `withRoot()` and the signaler lists once per report.
- Nit 6: the IDE reason is a named `const`.
- Nit 7: `jetbrainsPorts` is `readonly`.
- Nit 9: the Timeline keeps `atTop` only.
- Restore notice: while the reload restore runs, no "Component was detached"; the inspector note reads "Finding <name> on the reloaded page…".

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-tree-ui`: ADDED "No detached notice while a reload restore runs".

## Impact

`src/panel/tabs/components-tab.ts|html`, `src/panel/panel-app.ts`, `src/hook/overlay.ts`, `src/hook/leaks.ts`, `src/sidebar/components/settings-page.ts`, `src/panel/tabs/timeline-tab.ts`; their unit tests; user guide (Components, reload) and Antora `components.adoc` for the note. No permission, no dependency, no pre-hook bytes.
