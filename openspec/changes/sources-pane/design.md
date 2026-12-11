# Design

## Context

HEAD `10409a92` (names binding; `devtools.ts` and `vite.config.mjs` unchanged since `25bbcee5`). `createElementsSidebar` (`devtools.ts:202-240`) creates the Elements pane with `setPage('../sidebar.html')` and tracks its window through `onShown`/`onHidden` for `dispatchPanelVisibility` and `syncStreaming` (:224-235). The devtools page already brokers between surfaces: `surfaceFrames` (:35, set at :181), `deliverOpen` (:542-545), the panel and pane windows. `vite.config.mjs` copies `sidebar.html` and `panel.html` (:83-84) and lists entries under `input` (:96). `inspector-view` has a `readonly` bindable (`inspector-view.ts:365`). Spike evidence: the archived `sources-pane-spike/design.md`, Results. Contracts: `docs/team/architecture.md` section 4 (the shell's hook calls); a new window event name and detail type in `types.ts` for the selection report (`SELECTION_REPORT_EVENT`, `{ componentId, frameUrl }`).

## Decisions

**D1 Surface.** `sources.html` mirrors `sidebar.html`; `src/sources/main.ts` registers what the shell uses (per CLAUDE.md); `SourcesApp extends DevtoolsShell` with the compact `inspector-view` and `readonly.bind="true"`. Styles come from the shared `sidebar-app.css`; no own CSS file unless a panel-only rule is needed.

**D2 Last selection.** The panel and the Elements pane dispatch `SELECTION_REPORT_EVENT` on their own window on each selection; the devtools page listens on the windows it holds and keeps the last `{ componentId, frameUrl }` for the inspected tab. On the Sources pane's `onShown` it hands the value over with a window event, as `deliverOpen` does. No hook change, no new transport.

**D3 Reads.** On `onShown`, on Refresh and on each `chrome.devtools.panels.sources.onSelectionChanged` (it fires at each pause; a file opened by hand costs one extra read). The pane joins `dispatchPanelVisibility` and `syncStreaming` like the Elements pane, so streaming is on only while a surface is shown; batches arrive only after Resume, and the pane does not claim live values while paused.

**D4 Read-only (Project Owner, 2026-12-11).** An edit while paused is written at once but re-renders only after Resume, and without `chrome.debugger` the pane cannot see Resume. The pane is read-only; the note under the header points to the panel and the Elements pane.

**D5 Paused-frame scope.** While paused, `inspectedWindow.eval` runs in the paused call frame, so a frame local can shadow a bare global name. The first hook-read task lists every expression the compact inspector sends and checks that each reaches page state through `window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__` (or `globalThis`) only; an e2e pauses in a function with locals named `window`, `document` and `hook`.

**D6 Build.** `vite.config.mjs`: `sources.html` copied next to `sidebar.html` and `src/sources/main.ts` under `input`; it shares the `devtools-shell` and `preferences` chunks. Bytes of `build/sources.js` recorded.

## Risks / Trade-offs

- [Chrome's behaviour while paused] Headless only, as the spike; a headed difference is the user's manual check.
- [Iframe apps while the top frame is paused] Not checked by the spike; the e2e covers the top frame, and the guide names the gap if the build finds one.
- [A third surface] It reuses the shell; its only new code is the selection hand-over and the read triggers.
