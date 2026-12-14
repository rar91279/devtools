## Context

Read on 2026-12-14 at `fe157ce1`:
- Discovery: `SidebarDebugHost.listFrames()` probes the documents from `getResources()` plus same-origin child frame URLs, one eval per candidate (`FRAME_PROBE` reads the pre-hook's `apps`); no iframe document means no probe (frame-selection "No iframes").
- Every debug-host eval goes through `evalAt(frameURL, …)`; `selectFrame(url, surface)` stores the frame and asks the DevTools page to install the hook, stream and apply settings there (`au-devtools:frame`). `devtools.ts` keeps one frame per surface and turns streaming off in a frame no surface uses.
- `panel-app.ts` holds `frames`, `selectedFrame`, `refreshFrames`, `chooseFrame`, `switchFrame` (which unmounts and mounts every tab), `onFrameGone`, `enterFrame` (Open in Aurelia panel from the Elements pane, round 32) and `focusFrameSelect`.
- `components-tab.ts` reads one tree (`getComponentTreeV2`), keys rows by `aui-N`, and keeps parents, stars, selection restore and console slots by that id; `aui-N` ids restart per frame, so two frames can both have `aui-3`.
- Backlog "#77 rest", round 33 review: the merged tree is implementable but L and replaces R6-6.

## Goals / Non-Goals

**Goals:** one tree with every frame app with a distinct URL; zero extra cost without iframes; bounded cost with iframes; nothing a user can do today in a frame is lost.

**Non-Goals:** same-URL frames and `about:blank`/`srcdoc` frames (documented limits; that part of #77 is closed as not buildable); frame rows in the Elements pane (it already follows `$0` into its frame); nested frame placement under the owner inside another frame.

## Decisions

D1. Frame rows. The Components tree gets a row kind `frame` labelled "iframe <host/path>" (title the full URL, badge "Aurelia 1" or "Aurelia 2"), placed after the children of its owner component (D2) or at the end of the top level. Frames that DevTools cannot evaluate are listed as "iframe <host/path> (cannot inspect)", not expandable. A frame row is a tree item like the others (keyboard, type-ahead); selecting it shows "This row is an iframe. Expand it to see its app." in the inspector.

D2. Owners. When discovery finds at least one frame with an app, one eval in the top frame calls the new hook read `getFrameHosts()`, which lists each `iframe` element's resolved `src` and the `aui-N` id of its nearest component (or `null`). A frame is placed under the owner whose iframe `src` equals the frame's document URL (the URL DevTools addresses, frame-selection "Frames found at their current URL"); otherwise at the top level. Frames inside frames are placed at the top level with their full label. The read is a `querySelectorAll('iframe')` plus one owner walk per iframe; it is skipped when there is no frame document.

D3. Lazy and capped. A frame's tree is read (`getComponentTreeV2` with `frameURL`) only while its row is expanded, and streamed (tree-changed) only then: the panel tells the DevTools page its set of read frames (top frame, expanded frames, the frame of the selection), at most 8, and `devtools.ts` streams and applies settings in exactly those. At most 8 frame rows are listed, in document order; more give a muted row "<n> more frames not listed". Frame rows start collapsed, except when the top frame has no app: then the listed frames start expanded (they are the only content). Expanded state is kept per frame URL for the panel session.

D4. Keys. A row inside a frame has the key `aui-N@<frame URL>`; top-frame rows keep `aui-N`, so every top-frame contract (stars, selection restore, console references, Open panel requests, e2e selectors) is unchanged. The panel splits the key before every debug-host call and passes the frame; the debug host gets `readTree(frameURL)` and keeps `evalAt` as the one eval helper. Find component and the search qualifiers match the rows that are loaded (top frame and expanded frames); the guide says so.

D5. Selection and other tabs. Selecting a component in a frame calls `selectFrame(url, 'panel')` (hook install, streaming, settings) without unmounting the Components tab, then selects the raw id there. The other tabs follow the frame of the selected component: when it changes, they mount again as `switchFrame` does today, the toolbar shows the muted label "App in <host/path>" (title the full URL) in the place of the old Frame select, and "Other tabs now show the app in <host/path>." is announced. Back in the top frame the label goes.

D6. Frame gone. A frame row disappears when discovery no longer lists it, or an eval in it fails with `E_NOTFOUND`. If the selection was inside it, the top frame's first component is selected, the other tabs go back to the top frame and "The frame of the selected component is gone." is announced. A top navigation clears every frame row and expanded state.

D7. Elements pane links. "App in an iframe?" becomes the link "Show the frames in the Aurelia panel", which opens the panel and focuses the first frame row (expanding it); with no frame row it still announces "This page has no other frames with an Aurelia app.". Open in Aurelia panel with a `frameUrl` expands that frame row and selects the component's `aui-N@<frame URL>` row; a frame that cannot be inspected keeps the round 32 announcement. `OpenPanelMessage.focus: 'frame'` stays as the message value.

D8. Removed. The Frame select, its narrow-layout rule, `chooseFrame` and `focusFrameSelect` go; architecture R6-6 is replaced by a row for this decision.

## Risks / Trade-offs

- L change in the panel's busiest tab. Mitigation: the top-frame key and every top-frame path stay as they are; the frame paths are new code behind frame rows that only exist on pages with iframe apps.
- Streaming in up to 8 frames costs per frame like the top frame does today; only expanded frames stream.
- Two frames with the same URL show as one row (the documented limit); `about:blank`/`srcdoc` apps are not listed (documented limit).
- Other tabs still show one app at a time; the "App in" label makes that visible.

## Results

Built on 2026-12-14 on `feat/aurelia-panel`:
- `220080b1` hook `getFrameHosts()` (overlay `frameHosts`: each iframe's resolved `src` and `nearest(iframe)` id), both versions.
- `abdd8b3d` `devtools.ts`: `au-devtools:frame` takes `reads`; each surface keeps a frame list (at most 10), new frames get the hook, streaming and the settings, dropped ones are turned off.
- `2f801e6a` debug host: `getComponentTreeV2(options, frameURL)`, `getFrameHosts()`, `readFrames(urls)`; frame keys `id@<url>` (and `id@` for the top frame) highlight and reveal in their frame; `onFrameTreeChanged(frame)` for tree changes of the other read frames.
- `968e522b` tree view: `lazy` rows and `onToggle`.
- `0007ce0d` Components frame rows, `followFrame`, the "App in" label, Frame select removed, Elements pane link text.
- `51dbc332` gone frames (an `E_NOTFOUND` outside the probe) are not listed; a frame with no hook yet keeps its row; the pane's frame request waits for the first tree read.
- `c55772ef` e2e; `f1384888` the selection's frame stays read when its row collapses.

Deviations from the decisions above:
- D2: the owner read runs with every tree read on a page with frame rows (one top-frame eval), not once per discovery; a page without frame rows makes none.
- D3: the read set sent to the DevTools page is the top frame plus the expanded frames; the selection's frame is the surface's own frame, so the cap is 10 per surface (top, selection, 8 rows).
- D5: when the top frame has no app, the other tabs follow the first iframe app (otherwise the panel would show no tabs at all). So the "Frame removed" scenario on `frames.html` ends with "App in localhost:4173/", the remaining app.
- D6: a gone frame is also kept out of the list while DevTools still reports its document (`goneFrames`), which the e2e showed after removing the cross-origin iframe.
- Frame rows that move with `pushState` may be re-keyed by their new URL once a batch reports it (`fromSelectedFrame`), as the selected frame was before.

Tests (targeted): unit `hook-overlay` 50, `devtools-panel` 47, `sidebar-debug-host` 262, `tree-view` 42, `components-tab*` (with the new `components-tab-frames`, 15) and `panel-app` 227, `sidebar-app` + `state-notice` 89, `spacing` + `styles` 9. E2E headless: `iframe-apps-devtools` 8/8 (Aurelia 1 first), its Aurelia 1 tests 6/6 with repeat-each 3, `navigation-recovery-devtools` 2/2, `panel` + `panel-components` + `panel-components-live` 72/72, `aurelia1-devtools` + `panel-components-devtools` + `tree-virtualisation-devtools` 46/46. `openspec validate merged-frame-tree --strict` and `--specs --strict` (48/48) pass. `hook.js` 237,694 bytes (+133), `prehook.js` 3753 bytes, unchanged.

Not measured: 1.1 and 6.1 (`HOOK_MEASURE` and eval counts against `fe157ce1`) need the starting commit built, which needs a worktree (not allowed); left for the round 42 QA A/B. By construction a page without iframes makes the same single tree eval as before (unit "No iframes").
- Round 43 (`round-42-leftovers` D7, 2026-12-14): `TREE_MEASURE=1` (`e2e/tests/tree-read-measure-devtools.spec.ts`), 5 runs per build interleaved with the `fe157ce1` build (from `git archive`, no worktree), 20 add-user tree reads per run on the v2 `index.html`: inspectedWindow evals in the window around each read, median 2 in every run of both builds (45 per run for both, once 46 on the new build); median click-to-row time 359-361 ms on the new build against 359-362 ms on `fe157ce1`. No extra eval per tree read and no rise beyond noise. `hook.js` 235,871 bytes at `fe157ce1`, 237,694 at the round 42 QA; idle cost from the round 42 QA A/B (v2 idle 4.8-6.0 / 4.6-5.3 ms, v1 2.8-3.0 / 2.8-3.0, ranges overlap). `frames.html` and the Components mount time have no comparable baseline (the Frame select read one frame at a time and remounted every tab), so they are recorded as not comparable.
