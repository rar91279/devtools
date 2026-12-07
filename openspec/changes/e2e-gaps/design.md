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
