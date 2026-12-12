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

## Results (2026-12-12)

**Built as designed, with these changes:**
- D1: the pane binds the inspector's new `editable` bindable (false), not `readonly`. `readonly` means a detached component: it disabled Reveal and Open with "Component was detached" and hid Reactivity. `editable=false` drops only the edit and force controls (property rows, computed setters, scope-chain rows, Force). Watches stay.
- D1/D6: `src/sources/main.ts` imports no CSS and `sources.html` links `build/sidebar.css`. Importing `sidebar-app.css` from a second entry moved those styles into a shared chunk (`sidebar-app.css`) that `sidebar.html` does not link.
- The inspector header now wraps its actions below the name when the pane is narrower than about 330 px (`.component-header` `flex-wrap`, identity basis 8em). In the Sources sidebar (about 270 px) the labelled actions had squeezed the name to nothing; this was also true of the Elements pane at that width. Wider layouts are unchanged (all docs screenshots regenerated; only run noise differed and was reverted).
- D2: the report carries the reporting surface's `debugHost.frameURL`; the pane calls `selectFrame(frameUrl, 'sources')` only when it differs from its own frame. The devtools page forgets the last selection when a new document loads (`timeOrigin` changed).
- D3: besides the reads, the pane never follows the Elements selection (`followsElements = false` in the shell, so the Follow setting cannot turn it on).

**D5, the expressions the compact inspector sends.** Every hook call goes through `evalHook` (`(function(){ const hook = globalThis.__AURELIA_DEVTOOLS_GLOBAL_HOOK__; … })()`), `selectComponentByKey`, `getDetectionState`, `getExpandedValue` and the FRAME_PROBE. All of them used `window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__` (and `window.__AURELIA_DEVTOOLS_DETECTION_STATE__`/`_DETECTED_VERSION__`), which a paused-frame local named `window` shadows: the e2e read nothing with them (checked by building the old expressions). They now use `globalThis`, in `sidebar-debug-host.ts` and in `devtools.ts` (`hookCall`, the hook presence check, detection and opt-out). `hook` is always declared inside the expression's own function, so a paused local `hook` cannot shadow it. Left bare: `location.href`/`location.origin` (page url for stars, workspace root) and `performance.timeOrigin`; a paused local of those names would mislead those reads. `$0`, `inspect()` and `getEventListeners` are Command Line API names, not shadowable by app code in practice. Not checked: iframe apps while the top frame is paused, and switching frames in Call Stack.

**1.1 / 5.1 selection cost.** Not measured. The change adds no page eval to a panel or Elements pane selection: one `CustomEvent` on the surface's own window and a listener in the devtools page that copies two fields. The Sources pane's own reads happen only while it is shown.

**Bytes.** `build/sources.js` 4 010 bytes (it shares the `devtools-shell` chunk and `build/sidebar.css`); `build/hook.js` unchanged at 235 759; `build/prehook.js` 3 753, unchanged; `manifest.json` unchanged.

**Known limits.** A component removed since it was selected keeps its last values in the pane (the read finds nothing and the view is left as it was). Headless DevTools only; a headed check of the pause flow is the user's manual check.
