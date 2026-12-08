# Design

## Context

Existing fixture switches: v2 `?stress`, `?many`, `?leak` (`home-page.ts`, `leaky-panel.ts`), `?plugins`, `?soak` (round 21). Main spec texts the cases read: `store-tab` "State over budget" ("State not kept: the Store tab keeps at most 8 MB of states and drops the oldest first.", "Too large to compare (over 1 MB)."); `memory-tab` "Page memory row" ("Page memory", "<n> MB (measured by Chrome)"); `leak-check` "Retaining path" (`window.pageCache.pages[0]`); the round 14 reload restore note ("<name> is not on the reloaded page. Selected its parent <name>.").

## Decisions

**D1 One case per gap, in the tab's existing spec file**:
(a) Store: `?bigstate` dispatches until the oldest state is dropped and once with a state over 1 MB; the selected rows show the two texts.
(b) Reload to an ancestor: select a component that `?gone` (or an existing conditional component) removes on reload; after reload the parent is selected and the restore note is read (and, after round 22 item 3, the finding note appeared first).
(c) Retaining path: `?leak` with a fixture `window.pageCache.pages` holder (added only if `?leak` does not already keep one); Check shows `window.pageCache.pages[0]`.
(d) Slow interaction: the fixture's slow button (round 14) recorded; Open in Sources on its longest script opens the fixture file.
(e) Isolated page: the fixture preview server sends `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp` for `/isolated/`; Memory shows a "Page memory" row.
(f) Zoom: Ctrl+wheel over the Profiler waterfall inside real DevTools changes the zoom label.
(g) v1 hover: on the v1 fixture, hovering the `repeat.for` row draws the overlay on its first element.

**D2 Polls, never sleeps** (round 16 `deterministic-timers`): every wait is `expect.poll` or a locator expectation.

## Copy

None.

## Risks

- COOP/COEP can block fixture assets without `Cross-Origin-Resource-Policy`; the route serves only same-origin files.
- The v2 fixture rebuild must leave the docs screenshots unchanged (flags default off).

## Build notes

- (a) `?bigstate` adds `Add big state` to `store-panel` (action `addBlob`, 1.5 MB per click). The three dispatches run in one page task before the Store tab is opened: once the panel has read a state it keeps it, so a state the page drops later still shows. That is the panel's own copy, not a defect.
- (b) Added third `user-card` (`.add-user-btn`) on both fixtures; the test reads the parent row's name from the tree and expects "Finding user-card on the reloaded page…" first, then the restore note.
- (c) No fixture change: the test stores the about page's view-model in `window.pageCache.pages[0]` during each round trip (an app-side cache), so the path is the only reason.
- (d) Aurelia attaches listeners as `handleEvent` objects, which the long animation frame timing reports as `BUTTON.onclick` with no file, so the existing Slow click has no Open in Sources. `?slowscript` adds `Slow script click` with a plain function listener (`busyScript` in `app.ts`); Open in Sources opens `src/app.ts` on its first line through the source map. New spec file `e2e/tests/profiler-devtools.spec.ts`, since the Profiler had no real-DevTools spec.
- (e) `?isolated` instead of an `/isolated/` route: the router has no such route, and a query keeps the home page. The vite dev and preview servers send COOP and COEP when the request has `isolated`. The Memory tab shows "<n> MB (measured by Chrome)" within 25 s.
- (f) In the new profiler spec: a CDP `mouseWheel` with Ctrl over the waterfall enables Fit and raises `--wf-zoom` above 1; the DevTools window's `devicePixelRatio` stays the same.
- (g) In `aurelia1-devtools.spec.ts`: the overlay reads `repeat` and starts at the first `user-card` and ends at the last.
- Both flag buttons are added in `attached()` from code, not with `if.bind` in a template: an extra `if` controller changed the fixture tree and broke three existing tests (hook-tree, overlay, panel-components-live) in the first full run.
- Each case was seen failing against a wrong expected text (store, Open in Sources while built; the other five by a mutation run).
