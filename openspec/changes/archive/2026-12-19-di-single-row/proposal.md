## Why

The user (2026-12-18, tab review Q5): "explore a simplified output with a single row per service in Injected services". Dependency injection stays open by default when the component injects something (decided with Q5, already the case since `di-first-class`).

Today each Injected services entry takes two to five lines: the field, the key and the kind; then "from <owner> · <lifetime>"; then "also registered in <owner> (not used)"; then the resolver or not-registered text; then up to four instance preview pairs. A real row from the user's screenshot reads "route  ICurrentRoute" over "from Root · singleton". With five services the section is 12 to 20 lines high, and the eye has to jump between lines to pair a field with where it comes from. The Container hierarchy below adds one line per container.

Feature id: user request 2026-12-18 (tab review Q5, `docs/team/tab-review-2026-12-18.md`, finding 2 and patterns C5, C6). Dependencies: `di-first-class` archived in round 66 without D4 "Used by" (moved to the backlog, ASK USER) (its "Injected services in the inspector" requirement is the list this change reshapes; its open tasks 2.3 and 3.2 do not touch the row).

## What Changes

- One line per injected service, in the panel and the Elements and Sources panes: `field  Key  kind · lifetime · Owner`, for example `route  ICurrentRoute  interface · singleton · Root`. The key stays the Show in Services link (panel), the owner stays the Select link.
- A farther registration that is not used becomes a warning-coloured `in 2 containers` at the line's end (the Services tab's words); which container, and "(not used)", go to the row's title and to the Services detail the key link opens.
- The resolver and not-registered texts: the row shows the short head ("not registered", "a resolver", "this component's container") only when no container answers; the full sentence goes to the title. Aurelia 1 resolver keys already say what they do in their name (`Lazy.of(ApiClient)`).
- The instance preview leaves the section: the field holding the service is under Properties, live and expandable.
- Below 320 px the kind word hides, the key and the owner ellipsize, and "in 2 containers" shortens to "×2".
- Container hierarchy folds to one line, `Root › app › service-scope`, with the same owner links.
- No hook change: every fact is already in `EnhancedDependencyInfo`.

Aurelia 1 and 2: both, same row; Aurelia 1 rows carry the resolver in the key name, Aurelia 2 resolver keys read "a resolver".

Not changed: which services are listed, the merge by key, the links' targets and labels, the section's place and default state, the empty text "Injects no services.".

Added in round 66: tab review finding 2. With nothing injected the header shows "none", the section starts collapsed and draws no Container hierarchy.

## Capabilities

### Modified Capabilities
- `component-inspector`: Injected services rows are one line with an unused-registration flag and a title; the Show in Services link names the container the row names; the Container hierarchy is one line.
- `di-introspection`: the real-fixture scenario of "Which container answers each dependency" reads the one-line row.

## Impact

- `src/sidebar/components/inspector-view.html` (DI block, about 45 lines to about 22), `inspector-view.ts` (row facts and title built in `mergeInjected`, `previewRows` and `shadowedText` go), `src/sidebar/styles/inspector-internals.css` (one-line `.dep-row`, breadcrumb hierarchy, one container query; preview and tree-marker rules go).
- Tests: `tests/inspector-view.spec.ts` (4 tests); e2e `aurelia1-devtools.spec.ts` (2), `inspector-devtools.spec.ts` (2), `services.spec.ts` (1), `two-apps-devtools.spec.ts` (selectors, 2); `inspector-links-devtools.spec.ts` and `pane-links-devtools.spec.ts` keep their `.container-tree button.container-owner` selector.
- Docs: `docs/user-guide.md` Dependency injection row, `docs/antora/modules/ROOT/pages/components.adoc` (the "Under each name a faint line" paragraph). No screenshot shows the section (`e2e/docs/screenshots.spec.ts` takes none of it).
- `build/hook.js`: 0 bytes. No dependency, permission, manifest, `types.ts` or pre-hook change.
