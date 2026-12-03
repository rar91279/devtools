# Tasks

Test-first: in each group, write the failing test, then the code. Verify every group with `bun test` and `bun run lint` (zero warnings); e2e groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>`.

## 1. Fixture

- [x] 1.1 Add `e2e/fixtures/aurelia-app/src/components/static-badge.{ts,html}` (plain text, no bindings), register it and render it in `app.html`; verify: the fixture builds and existing e2e specs that count components still pass (update their expected counts only where they assert the full tree).
- [x] 1.2 Reuse update-highlighting's `build:prod` (add it here if this change lands first, exactly as its task 1.3: fixture script `vite build --mode production --outDir dist-prod`, a second `webServer` on port 4174 in `e2e/playwright.config.ts`, `dist-prod` git-ignored). Leave the default `build` script unchanged. Add an e2e guard in a new `e2e/tests/reactivity.spec.ts` that the bundle under `e2e/fixtures/aurelia-app/dist-prod/assets` contains no `_subs`; verify: guard passes and the full e2e suite is green (failures on port 4174 caused by mangling are hook bugs to fix or report, not a reason to drop the scenario).

## 2. Shared contracts and binding ids

- [x] 2.1 Add `ReactivityEntryKind`, `ReactivityEntry`, `ReactivityNode`, `ReactivitySnapshot` and optional `getReactivity` on `AureliaHooks` to `src/shared/types.ts`, and add the method row to `docs/team/architecture.md` §4.1; verify: `bun run lint` and type check via `bun run build`.
- [x] 2.2 Unit test (new `tests/hook-reactivity.spec.ts`): a binding-id helper returns `binding-0..n` for bindings with an AST in `controller.bindings` order and skips AST-less ones; then extract that helper (and the binding `type` classifier) out of `extractTemplateBindings` in `src/hook/install.ts` and use it there; verify: new test and existing template-snapshot tests pass.

## 3. Hook: `getReactivity`

- [x] 3.1 Unit tests with mangled-shaped fakes (`{ ast, obs: { o: Map } }` bindings, `{ o, k, subs }` setter observers, `{ o, $get, obs }` computed observers reachable only through `vm.$observers`, minified class names): own property node with used-by binding entries; getter node with `isGetter`, `reads` (`this`) and used-by; getter entry in the read key's used-by; ordering scenario; interpolation read through `partBindings` mapped to the parent's `bindingId`; watcher entry of kind `watch` without `bindingId`; unresolvable observer skipped; foreign node labelled by AST path with `classHint`, fallback label, `classHint: null` for `Object`; no readers → `{ nodes: [] }`; throwing reader → `{ error }`; result survives `JSON.stringify`.
- [x] 3.2 Implement `src/hook/reactivity.ts` (`buildReactivity(controller, deps)`) until 3.1 is green; verify: `bun test tests/hook-reactivity.spec.ts`.
- [x] 3.3 Wire `getReactivity(componentId)` into `src/hook/install.ts` (registry lookup, v1 → `{ error: 'unsupported' }`, unknown id → `{ error }`, try/catch); unit test for the unknown-id and v1 paths; verify: `bun test`.
- [x] 3.4 e2e (hook contract, `injectHook(page)` + `page.evaluate`, production fixture at `http://localhost:4174`) in `e2e/tests/reactivity.spec.ts`: `user-card` gives `name` used by `initials` (get) and the `name` binding, `initials` reads `name`, `role` used by `isAdmin`, `isAdmin` used by the class interpolation; the `name` binding's `bindingId` equals the template snapshot's id for expression `name`; `service-scope` has `counter.count` with a `foreign` hint and `counter`; `static-badge` gives `{ nodes: [] }`; unknown id gives `{ error }`; verify: spec green.

## 4. Debug host

- [x] 4.1 Unit test in `tests/sidebar-debug-host.spec.ts`: `getReactivity('aui-4')` evals a string that embeds the id with `JSON.stringify`, wraps the call in `try` and returns the typed error object on failure; then add the method to `src/sidebar/sidebar-debug-host.ts`; verify: `bun test`.

## 5. Tree keyboard: Alt+Enter = open

- [x] 5.1 Unit tests in the `tree-view` spec: Alt+Enter on a focused row calls `onOpen` once and not `onSelect`; plain Enter calls `onSelect` only; Alt+Enter with focus outside the tree calls nothing; optional `keyshortcuts`/`title` on a `TreeItem` render as `aria-keyshortcuts`/`title` on the row. Implement in `src/sidebar/components/tree-view.{ts,html}`; verify: `bun test`.
- [x] 5.2 e2e (panel-bridge): in the panel Components tree, focusing a component row and pressing Alt+Enter calls `revealInElements` with its id once, same as double click (extend the existing double-click reveal check); verify: spec green.

## 6. Inspector Reactivity section

- [x] 6.1 Unit tests (`createFixture` + `tasksSettled`, new `tests/inspector-reactivity.spec.ts`): header "Reactivity" with `data-section="reactivity"` sits after Computed and before the DI header; no `getReactivity` call while collapsed, one call on expand; `user-card`-shaped data renders the three levels, badges (`get`, `1 reads`, `2 used by`) with spoken words, and Template kind labels; foreign class badge muted with the minified title; >8 nodes start collapsed, ≤8 expanded; collapse state survives a reload with equal nodes; empty → "No reactive dependencies" and count 0; error → `state-notice` with Retry that reloads only this section; v1 → "Not available for Aurelia 1." with no call; stale → no reload.
- [x] 6.2 Implement in `src/sidebar/components/inspector-view.{ts,html}` (`'reactivity'` in `LoadedSection` and `LOADERS` but not `LOADED_SECTIONS`; expand-gated `loadReactivity()` called from `toggleSection` and from component change while expanded, reusing `apply()`/`retry()`/`sectionErrors`; stale = `readonly`; loader, getters `showReactivity`, `reactivityNodes`, `reactivityCount`, `reactivityUnavailableMessage`, `reactivityInitiallyCollapsed`; header title "Dependencies as of the last evaluation") until 6.1 is green; verify: `bun test`.
- [x] 6.3 Unit tests for open: single click on a binding entry leaves `expandedSections.template` unchanged; double click and Alt+Enter expand Template, expand the binding, and focus `[data-binding-id]` with the announcer saying "Showing binding in Template"; getter/own-key entry focuses and expands its level-1 row; missing binding id reloads the template once and announces "Binding is no longer in the template" with focus kept; stale component → open does nothing. Implement (Template binding rows get `tabindex="-1"` and `data-binding-id`; `IAnnouncer` resolved in the inspector); verify: `bun test`.
- [x] 6.4 Unit test with fake timers: three `notifyPropertyChanged(selectedKey)` calls within 100 ms cause one `getReactivity` call 150 ms after the last; none for another key, when collapsed or when `readonly`; timer cleared on component change. Shell test (`DevtoolsShell` with a fake inspector): `onHookEvents` with a `property-changed` event and `onPropertyChanges` (poll fallback) for the selected component each call `inspector.notifyPropertyChanged` once with its key; neither calls it for another component. Implement (inspector method, shell `inspector` field, `view-model.ref` in `components-tab.html` and `sidebar-app.html`); verify: `bun test`.
- [x] 6.5 CSS in `src/sidebar/sidebar-app.css`: `@container` rule below 320px showing compact `reads·used by` counts, ellipsized labels with full `title`, existing tokens only; verify: `bun run lint` and task 7.3.

## 7. UI e2e

- [x] 7.1 e2e (panel-bridge, production fixture at `http://localhost:4174`) in `e2e/tests/reactivity.spec.ts`: select `user-card`, expand Reactivity, assert the `name`/`initials` rows and groups; `service-scope` shows a row `counter.count`; `static-badge` shows "No reactive dependencies" with count 0; verify: spec green.
- [x] 7.2 e2e (panel-bridge): single click on the `initials` binding entry keeps Template collapsed; double click expands Template and `document.activeElement` is the binding row; keyboard-only path (Tab into tree, Down to the entry, Alt+Enter) ends with focus inside the Template binding row; verify: spec green.
- [x] 7.3 e2e (sidebar.html at 220px): `initials` shows `1·1` and the section's `scrollWidth <= clientWidth`; verify: spec green.
- [x] 7.4 e2e over the real DevTools CDP path (pattern of `e2e/tests/store-devtools.spec.ts`, new `e2e/tests/reactivity-devtools.spec.ts`): open the Aurelia panel in a real DevTools window, select `user-card`, expand Reactivity, assert the `name` and `initials` rows load through `inspectedWindow.eval` with the real injected hook; press Alt+Enter on an entry and assert focus moves to the Template binding row and DevTools stays on the Aurelia panel; verify: spec green.

## 8. Docs and gate

- [x] 8.1 Add a "Reactivity" entry to `docs/user-guide.md` (what it lists, open via double click / Alt+Enter, Alt+Enter in trees, limits: own template only, not repeat/if views, last evaluation, Aurelia 2 only); verify: doc review.
- [ ] 8.2 Full gate: `bun test`, `bun run lint`, `bun run build`, full e2e suite; record manual checks done in real Chrome: Elements sidebar pane at its real narrow widths, screen-reader reading of badges and jump announcements, Alt+Enter not colliding with Chrome/DevTools, refresh after a getter's branch changes its reads.
  - Automated gate done: `bun test` 1269 pass, `bun run lint` clean, `bun run build` green, full e2e 288 pass. Manual checks in real Chrome (narrow Elements pane, screen reader, getter branch refresh) still open.
- [x] 8.3 Commit in small groups (`feat(hook): ...`, `feat(inspector): ...`, `test(e2e): ...`) with explicit paths and the Co-Authored-By trailer; verify: `git log`.

## Workflow follow-up

- Archive with `openspec archive reactivity-graph` after review.
- Step 2 (SVG graph) gets its own change reusing `getReactivity`.
