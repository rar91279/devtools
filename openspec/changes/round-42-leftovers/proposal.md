## Why

The round 42 QA did not pass on two defects, both from `merged-frame-tree`, and left one watch and four open measurement tasks:
1. Defect 1 (regression): `keep-selection-devtools` "a reload keeps the second user-card selected" announces "Selected user-card again after the page reloaded." but no row stays selected, 4 in 30 on both fixtures. The same test passes 30/30 on `fe157ce1` and on `58f6afd5` (end of item 3), so `merged-frame-tree` brought it.
2. Defect 2: `iframe-apps-devtools` "Open in Aurelia panel in the Elements pane": once DevTools tracks a same-origin iframe at its `history.pushState` URL, the Elements pane shows no component for an element inspected in that frame (4 of 4 such runs; 8 of 8 pass while DevTools still knows the loaded URL).
3. Watch: `site-access-devtools` Aurelia 2 lost the first row click after a navigation 3 in 8, also on `58f6afd5`. QA made the test click again (`e52d51e9`); it may be the panel dropping a click while the tree renders again.
4. Measurements left open: `merged-frame-tree` 1.1 and 6.1 (evals per tree read and tree read time on a page without iframes, against the starting commit) and `plugin-extras-b` 1.1 and 5.2 (idle and Timeline recording cost).

The user decided (2026-12-14, "start round 43, keep host permissions as built"): fix the leftovers, keep the manifest as built (no host-permission prompt, no notices), then archive the four round 42 changes.

Roadmap feature id: `round-42-leftovers` (roadmap "Next: round 43", item 1). Dependencies: none.

## What Changes

- A reload restore keeps the restored row selected: a tree read answered after a newer one no longer replaces the newer tree, and a page without iframe rows makes no extra tree read when the frame list is read again.
- The Elements pane finds a same-origin iframe both at the URL it loaded and at the URL `pushState` gave it, whichever DevTools answers at, and Open in Aurelia panel sends that URL.
- The lost first click after a navigation is diagnosed; if the panel drops a click on a row of the previous page's tree, that click is kept and applied to the new tree.
- Measure evals per tree read and tree read time on the v2 `index.html` against `fe157ce1`; cite the round 42 QA A/B for the plugin recording cost.
- Tick the open tasks of `audit-leftovers`, `plugin-extras-b`, `optional-host-permissions` (3.x and 4.x as not built by user decision) and `merged-frame-tree`, archive the four, one commit each, and close their backlog rows.

Not built (user): the host-permission prompt and its notices, Copy as Markdown, auto-open DevTools, the npm helper.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-tree-ui`: only the latest tree read is applied; a click on a row of the previous page's tree is kept for the new tree.
- `frame-selection`: the Elements pane names a same-origin iframe by the URL DevTools answers at, loaded or current.

## Impact

`src/panel/tabs/components-tab.ts` (`loadComponentTree`, `onFramesChanged`, `selectTreeNode`, restore), `src/sidebar/sidebar-debug-host.ts` (`SELECTION_FRAME`, `selectionFrame`, `evalIn` gone path), `tests/components-tab*.spec.ts`, `tests/sidebar-debug-host.spec.ts`, `e2e/tests/keep-selection-devtools.spec.ts`, `e2e/tests/iframe-apps-devtools.spec.ts`, `e2e/tests/site-access-devtools.spec.ts`, a new opt-in tree read measurement. The four round 42 changes move to `openspec/changes/archive/`. No new dependency, permission or manifest change; the pre-hook unchanged (3753 bytes, at most 3840).
