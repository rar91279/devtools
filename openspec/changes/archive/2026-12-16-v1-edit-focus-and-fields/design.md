## Context

Contracts: architecture section 4 (the panel writes through `setPropertyValue` via eval; tree changes are pushed as hook events). No new `types.ts` additions. Round 50 `editor-reopen-focus` and round 51 `v1-services-timeline-fixes` already keep row objects across pushes (`applyPushedValue`); this change follows the same rule.

## Decisions

**D1 Measure first (UX 8).** An e2e on the v1 fixture (Components tab, `counter` or `user-card`, keyboard: focus row, Enter, type, Enter) logs `document.activeElement` after the commit, whether the row element is the same node before and after, and whether a tree refresh ran in between. The fix goes to the step that fails: if the row node is replaced, `focusRowOf` runs again after the list settles (`tasksSettled`/`queueTask`, by property name, not by object); if the editor's blur moves focus first, the commit path focuses the row before the editor is removed. Shared code; the Elements and Sources panes get the same behaviour.

**D2 Own edit is not news.** The Components tab notes the time of the panel's last write (`onPropertyWritten`, already raised by the inspector) and skips the "Tree updated" announcement for a count change within 1000 ms after it. The tree still refreshes; screen-reader users hear the edit result from the row, not a tree count.

**D3 Measure first (UX 21).** On the v1 fixture, read `Object.getOwnPropertyDescriptor(vm, 'bindings')` and compare `vm.bindings` with `controller.view.bindings` for three components. If the framework owns it (identity with the view's bindings, or set by `aurelia-templating`), the v1 property reader skips a key whose value is the controller's own `view.bindings` (identity check, no name list). If not, nothing is hidden; Results record what sets it.

## Risks

- D2 hides a real tree change that happens within 1 s of an edit (an edit that toggles an `if.bind`); the tree itself updates visibly and the next change is announced.
- D3 may find no framework source; then the row closes as "app field" and the spec scenario is replaced by the finding.

## Results

- D1 (real DevTools, `editing-gaps-devtools`, counter `value`, real Enter / insertText / Enter): before the fix focus ended on `<body>` on Aurelia 1 and Aurelia 2 alike, and the row element was a new node after the commit. The edited row re-renders when its editor closes (`isEditing` is part of the row), so nothing was there to keep focus; a tree refresh or push can replace the list after that too. Fix in `property-list`: after Enter commits, the row with the edited path is focused in a queued task, and again when `properties` changes within 2 s, but only while focus is on `<body>` (a user who moved on keeps their place). After the fix focus is on the `value` row 1.5 s later on both versions.
- D2: there was no `onPropertyWritten`; `property-list` now raises `au-devtools:property-written` for each write (edit, add, delete) and the Components tab skips "Tree updated" for a count change within 1000 ms of it. The counter edit itself caused no count change in the e2e on either fixture, so the e2e checks only that nothing is announced; the 1 s rule is covered by the unit test.
- D3: no Aurelia 1 module sets `bindings` on a view-model (`aurelia-templating` sets it only on `View`). The `bindings: Array(5)` row was built by the hook itself (`component-info.ts` unshifted `getControllerBindings(controller)`, i.e. `controller.view.bindings`, with owner the controller). It is the framework's list and is shown in Internals › Controller and decoded in Internals › Template, so the synthetic row is removed on Aurelia 1 as it was on Aurelia 2 in round 40; an app's own `bindings` field is still read by `Object.keys(viewModel)`. The requirement stays, worded on the finding, and the round 40 requirement "No made-up bindings row on Aurelia 2" is modified (its "Aurelia 1 keeps the row" sentence goes). `instructions` (Aurelia 1) was not part of UX 21 and stays.
