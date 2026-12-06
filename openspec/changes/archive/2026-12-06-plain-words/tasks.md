# Tasks

TDD order: in each group, update or write the failing test first, then change the copy. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never touch ports 4180/4181).

## 1. Glossary

- [x] 1.1 Add the "Words" glossary to `docs/team/design-constraints.md` and the drift checklist line to `architecture.md` §10.

## 2. Names and loading texts

- [x] 2.1 Unit tests for the renames (Profiler, Messaging, inspector container icon and DI button, loading texts, placeholders). Change the templates and constants; grep `tests/`, `e2e/`, `docs/`, `openspec/specs/` for every old string and update them.

## 3. Clear shortcut

- [x] 3.1 Unit tests: `isClearShortcut`; Timeline, Store (Ctrl+L and Ctrl+K), Messaging Messages and Profiler clear on Ctrl+L outside text fields; titles name Ctrl+L. Implement.

## 4. Messages and notices

- [x] 4.1 Unit tests for the D4 texts (Messaging, Store branch, live updates, pane early events). Implement.
- [x] 4.2 Unit tests for the v1 tab notes, the Profiler and Messaging notices and "Open Timeline". Implement in `tab-bar`, `panel-app`, `profiler-tab`, `messaging-tab`.
- [x] 4.3 Unit tests for the `not-found` notice (panel, pane with and without iframes). Implement in `state-notice`.

## 5. E2E, docs, build

- [x] 5.1 E2E: v1 tab notes and both "Open Timeline" buttons (`aurelia1-devtools.spec.ts`); Ctrl+L in Messaging; existing specs with renamed strings green.
- [x] 5.2 Sync `openspec/specs` (`ui-states`, `devtools-panel`, `messaging-tab`, `profiler-tab-ui`, `store-tab` and every spec quoting a renamed string); user guide; Antora pages (`shortcuts.adoc` Ctrl+L, `store.adoc`, `messaging.adoc`, `profiler.adoc`, `aurelia-1.adoc`, `troubleshooting.adoc`); refresh affected screenshots.
- [x] 5.3 `bun test`, `bun run lint`, touched e2e and `bun run build` green.

## Build notes

- 4.2: only the Profiler is marked. Messaging works on Aurelia 1, so it gets no note and no v1 notice; the Messaging delta spec drops that requirement. `PanelApp.showTab(id)` switches and focuses the tab button for "Open Timeline".
- 4.3: the pane learns about iframes from `listFrames()` (more than the top frame) when the notice turns to `not-found`.
- Extra: the Messages-types empty state follows the same wording ("No message types yet. They appear when the app subscribes with a message class."). The panel tab list scrolls below 720px instead of running under the toolbar, and the tab note is hidden there (still in the title).
- Not done: the Router (`router-direct`) and the Messaging (old hook) "Not supported in this version" notices keep their text; backlog round-8 candidate 14.
