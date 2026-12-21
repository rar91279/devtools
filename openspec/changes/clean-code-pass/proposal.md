## Why

Round 80 item 1 (user, 2026-12-21: "CleanCode, DRY"). The planner's read-only audit of `src/` (ponytail audit, a duplicated-window scan over every `.ts`/`.html` file in `src/`, an unused-export scan and an unused-member scan of the view-models in `src/panel`, `src/sidebar` and `src/sources`) found little dead code and few near-copies in the panel and the shared components; the findings worth acting on are listed below. The hook-side near-copies are item 2 (`hook-lean`), because they also shrink `hook.js`.

## What Changes

- Delete eight view-model members that no template and no other source file reads (only unit tests, or nothing): `ComponentSearch.isActiveSearchResult`, `InspectorView.hasEnhancedDependencies`, `snapshotRows`, `isBindingExpanded`, `isControllerExpanded`, `PropertyList.isCopied`, `TreeView.totalCount`, `DevtoolsShell.selectedKindLabel`; their unit cases go with them, or move to what the template reads.
- Delete the unused `.preview-val` selector in `src/sidebar/styles/base.css`.
- `InspectorView`: `componentChanged()` and `binding()` start the same seven section loads; one private method starts them.
- A unit guard that fails when a view-model member in `src/panel`, `src/sidebar` or `src/sources` is read by no template, no other source file and no e2e spec, so dead members do not come back.
- No behaviour change: no UI text, selector, setting or hook API changes.

Not merged, with reasons (design "Not merged"): the Messaging and Store `recordOrigins`/`openSite`/`openSiteInEditor` triplet, the Components and Router `step`/`onSearchKeydown`, and the selection eval in `sidebar-debug-host.ts` that copies the hook's `getDomPath`.

## Capabilities

### New Capabilities
(none)

### Modified Capabilities
- `release-packaging`: a lean-source guard for view-model members.

## Impact

`src/sidebar/components/component-search.ts`, `inspector-view.ts`, `property-list.ts`, `tree-view.ts`, `src/sidebar/devtools-shell.ts`, `src/sidebar/styles/base.css`; unit specs `tests/component-search.spec.ts`, `tests/inspector-view.spec.ts`, `tests/property-list.spec.ts`, `tests/tree-view.spec.ts`, `tests/sidebar-app.spec.ts`; new `tests/lean-source.spec.ts`. 0 hook bytes. Aurelia 1 and 2 alike. UX noise check: nothing visible changes.
