# Design

## Context

Line numbers at the review (`4ef506d`) and at HEAD `5bcab4a` differ; names are binding. Round 20 moves none of these files. `components-tab.ts`: `selectComponent` (always `true`), `isStale` getter (`knownParents.has(id) && !parents.has(id)`), `restore`/`restoreTimer` with `startRestore`, `continueRestore`, `finishRestore`, `endRestore`, `restoreNote`. `overlay.ts`: `innermostTemplateController` maps every template-controller child's views before `find`. `leaks.ts`: `reasonsOf` calls `withRoot()` and scans signaler lists with `bindings.some(list.includes)` per leaked component. `settings-page.ts`: the "not answering"/"no IDE found" ternary in a template literal; `jetbrainsPorts = JETBRAINS_PORTS` (set by `e2e/tests/open-in-editor-devtools.spec.ts` through `panel.eval`). `timeline-tab.ts`: `stick` copies `atTop` in `onListScroll`.

## Decisions

**D1 Nits as the review suggests**, each behaviour-neutral, each its own commit with its test: 1 (`void`, callers adjusted), 2 (a `for` loop with early return over views; the overlay keeps the last hovered element and its answer and reuses it while the element is the same), 3 (collect once per `finishLeakCheck` report and pass in), 6 (`const reason = …`), 7 (`readonly jetbrainsPorts`; the e2e's runtime assignment still works, product code cannot reassign it in TypeScript), 9 (`atTop` only; `onListScroll` sets `newCount = 0` when at the top).

**D2 Restore notice.** `isStale` also requires `!this.restore`. A getter `findingNote` returns `Finding ${name} on the reloaded page…` while `restore` is set (name: the last step of `restore.path`), else `null`; the existing `inspector-note` paragraph shows `restoreNote ?? findingNote`. The note is announced once when the restore starts (shared announcer). After `RESTORE_MS` without a match, today's behaviour holds (detached notice, or the ancestor note of `finishRestore`).

## Copy

`Finding user-card on the reloaded page…` (selected component name, U+2026). Nothing else visible changes.

## Risks

- Nit 2 caching must drop its cache on tree changes; the overlay already clears on tree change events, so the cache is cleared there too.
- `isStale` must stay a getter that reads `this.restore` directly (Aurelia tracks what the getter touches).
