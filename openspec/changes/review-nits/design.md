# Design

## Context

Line numbers at the review (`4ef506d`) and at HEAD `5bcab4a` differ; names are binding. Round 20 moves none of these files. `components-tab.ts`: `selectComponent` (always `true`), `isStale` getter (`knownParents.has(id) && !parents.has(id)`), `restore`/`restoreTimer` with `startRestore`, `continueRestore`, `finishRestore`, `endRestore`, `restoreNote`. `overlay.ts`: `innermostTemplateController` maps every template-controller child's views before `find`. `leaks.ts`: `reasonsOf` calls `withRoot()` and scans signaler lists with `bindings.some(list.includes)` per leaked component. `settings-page.ts`: the "not answering"/"no IDE found" ternary in a template literal; `jetbrainsPorts = JETBRAINS_PORTS` (set by `e2e/tests/open-in-editor-devtools.spec.ts` through `panel.eval`). `timeline-tab.ts`: `stick` copies `atTop` in `onListScroll`.

## Decisions

**D1 Nits as the review suggests**, each behaviour-neutral, each its own commit with its test: 1 (`void`, callers adjusted), 2 (a `for` loop with early return over views; the overlay keeps the last hovered element and its answer and reuses it while the element is the same), 3 (collect once per `finishLeakCheck` report and pass in), 6 (`const reason = …`), 7 (`readonly jetbrainsPorts`; the e2e's runtime assignment still works, product code cannot reassign it in TypeScript), 9 (`atTop` only; `onListScroll` sets `newCount = 0` when at the top).

**D2 Restore notice.** `isStale` also requires `!this.restore`. A getter `findingNote` returns `Finding ${name} on the reloaded page…` while `restore` is set (name: the last step of `restore.path`), else `null`; the existing `inspector-note` paragraph shows `restoreNote ?? findingNote`. The note is announced once when the restore starts (shared announcer). After `RESTORE_MS` without a match, today's behaviour holds (detached notice, or the ancestor note of `finishRestore`).

**D3 Audit items** (`docs/team/audit-perf-memory.md`; behaviour-neutral except D3.4, one commit each with its test):
- D3.1 F3: `message-log.ts` `describe` caches its row per callback function in a `WeakMap` (the stack is parsed once per subscription); `record` copies the cached row.
- D3.2 F5: `timeline.ts` `ownerOf` keeps a `WeakSet` of bindings the walk did not find, like `v1Misses`; it is cleared in `onTreeChanged`. A missed binding returns `undefined` without a walk until then.
- D3.3 F9: delete the `getComponentTree` and `getAllInfo` fallbacks in `selectComponentByKey` (instance ids and `findControllerByKey`'s definition-key DOM scan already cover every key the fallbacks could match), `SidebarDebugHost.getComponentTree` and hook `getSimplifiedComponentTree` (no callers). hook `getComponentTree` stays (Aurelia 1 search) and `getAllInfo` stays (used inside the hook).
- D3.4 F15: the hidden/visible logic of `PanelApp.setVisible` (stop and start detection polling, `debugHost.setActive`) moves into `DevtoolsShell.onSurfaceVisibility`, so the Elements pane gets it too; `PanelApp` keeps its own extras (frames, status, announcer).
- D3.5 Forwarding pairs: delete the `DevtoolsShell` get/set pairs `detectionState`, `extensionInvalidated`, `hasPreHook` and the getters `aureliaVersion`, `isDetected`; templates bind `status.*`; `checkExtensionInvalidated` sets `status.invalidated`; tests (`panel-app.spec.ts`, `sidebar-app.spec.ts`) read `status`.

## Copy

`Finding user-card on the reloaded page…` (selected component name, U+2026). Nothing else visible changes.

## Risks

- D3.3: a key no live component has still answers "not found", as the fallbacks did (they could not match it either). Full Playwright run covers selection paths.
- D3.4: the pane must resume detection when shown; a unit test pins hide then show.
- D3.5: Aurelia tracks `status.x` through the template directly, which is what the getters forwarded.

- Nit 2 caching must drop its cache on tree changes; the overlay already clears on tree change events, so the cache is cleared there too.
- `isStale` must stay a getter that reads `this.restore` directly (Aurelia tracks what the getter touches).
