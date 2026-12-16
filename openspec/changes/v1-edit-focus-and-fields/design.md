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

(Filled by the developer.)
