# Design

## Context

- The pre-hook (`build/prehook.js`) runs in all frames at `document_start` in the MAIN world and records `apps` (v2 `au-started`, v1 `aurelia-composed`) on `window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__`.
- The content scripts (`contentscript.js`, `detector.js`) also run in all frames; `contentscript.ts` forwards hook batches with `runtime.sendMessage`, so `sender.frameId` and `sender.url` identify the frame.
- `devtools.ts` installs the full hook with `inspectedWindow.eval(source)` (top frame) and applies streaming and stored prefs after each install.
- `sidebar-debug-host.ts` calls `chrome.devtools.inspectedWindow.eval` at about a dozen sites plus `callHook`; the receiver drops `sender.frameId !== 0` (hook-event-stream spec).
- `inspectedWindow.eval(expr, { frameURL })` evaluates in the frame whose URL matches; with duplicate URLs Chrome uses the first. Whether it reaches out-of-process (cross-origin) iframes from an extension is not verified: task 1.1 spikes it.

## Goals / Non-Goals

**Goals:** inspect an Aurelia app inside an iframe with every panel tab, choosing the frame explicitly; no change for pages without Aurelia iframes.

**Non-Goals:** several frames at once, sidebar frame following, `about:blank`/`srcdoc`, same-URL disambiguation.

## Decisions

**D1 One eval helper.** `SidebarDebugHost.evalIn<T>(expr, cb)` calls `inspectedWindow.eval(expr, this.frameURL ? { frameURL: this.frameURL } : {}, cb)`. Every existing call site switches to it (a unit test fails if `chrome.devtools.inspectedWindow.eval` is called anywhere else in the class). `frameURL` is `null` for the top frame.

**D2 Discovery.** `listFrames()` reads `getResources()`, keeps `type === 'document'` URLs other than the top URL, de-duplicates, and probes each with `evalIn`-style `{ frameURL }`: `(() => { const h = window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__; const a = h && h.apps; return a ? { count: a.length, version: (a[0] && a[0].version) || 2 } : null })()`. A probe exception marks the frame `inspectable: false`. Re-run on `onResourceAdded` for documents (debounced 300 ms), on navigation, and when the Frame select opens. Only while the panel is shown.

**D3 Frame select.** In the panel toolbar, before the settings gear: `<select aria-label="Frame" title="Choose which frame's Aurelia app to inspect">`, rendered only when at least one iframe has apps. Options: "Top frame" (always first; "Top frame (no Aurelia)" when the top has no app) and per iframe `<host><path>` with the full URL as title; non-inspectable frames are `disabled` with the label suffix " (cannot inspect)". Narrow layout (< 400 px container): the select shrinks to 120 px with ellipsis.

**D4 Switch.** `selectFrame(url | null)`: set `frameURL`; send `{ type: 'au-devtools:frame', tabId, frameURL }` to the devtools page, which installs the hook in that frame (same presence check and source, with `{ frameURL }`), turns streaming on there and off in the previous frame, and re-applies the pref-to-hook table there; then the shell runs its navigation path (all tabs reload, selection cleared) and announces "Inspecting <label>.". Prefs that the hook applies (performance track, update highlighting) follow the selected frame only.

**D5 Receiver filter.** Accept `au-devtools:events` when `sender.tab.id` matches and either no iframe is selected and `sender.frameId === 0`, or an iframe is selected and `sender.url` equals `frameURL` after dropping the hash. Batches from other frames are dropped as before.

**D6 Frame gone.** If the selected frame disappears or navigates (probe returns no apps or an eval error "frame not found"), the panel switches to the top frame and announces "The selected frame is gone. Showing the top frame.". Top-frame navigation resets the selection to the top frame.

**D7 Elements sync.** Panel -> Elements (`inspect(host)`) works in the frame. Elements -> panel: the `$0` eval runs in the panel's chosen frame; an element from another frame yields nothing, as for non-Aurelia elements. The sidebar pane follows the selected element into its frame (user decision, see "As built").

**D8 Selection memory.** In memory for the DevTools session only; not stored.

## Contracts (`src/shared/types.ts`, block `// iframe-apps`)

```ts
export interface InspectedFrame { url: string | null; label: string; apps: number; version: 1 | 2 | null; inspectable: boolean }   // url null: top frame
export interface FrameSelectMessage { type: 'au-devtools:frame'; tabId: number; frameURL: string | null }
```

Debug host: `listFrames(): Promise<InspectedFrame[]>`, `selectFrame(url: string | null): Promise<void>`, `frameURL` (read only). No new hook methods.

## Data flow

Pre-hook per frame (apps) -> debug host probe (`getResources` + `eval { frameURL }`) -> Frame select -> `au-devtools:frame` -> `devtools.ts` installs hook in that frame -> all pulls via `evalIn` with `frameURL`; pushes from that frame's content script pass the `sender.url` filter.

## Aurelia 1 vs 2

Both: the pre-hook records v1 and v2 apps; the hook in a frame behaves as in a top frame.

## Performance budget

| Item | Budget | Check |
|---|---|---|
| Pages without Aurelia iframes | one `getResources` call per panel show; no select | unit |
| Probes | one eval per document URL per discovery run, debounced 300 ms | unit |
| Switch to a frame | hook install + tab reload ≤ 1 s on the fixture | e2e-cdp (loose) |

## Risks / Trade-offs

- [Cross-origin (OOPIF) frames may reject `frameURL` evals from extensions] -> spike first; if rejected, those frames are listed disabled with " (cannot inspect)" and the guide says so.
- [Two iframes with the same URL] -> the first wins (Chrome's rule); documented.
- [`sender.url` differs from `frameURL` after `pushState` inside the frame] -> compare after a re-probe on mismatch: if the selected frame's probe still finds apps under the new URL from `getResources`, update `frameURL`.
- [Every eval site must pass the frame] -> D1 helper plus the unit test that forbids direct calls.

## Open Questions

- None. The user decided that the Elements sidebar follows elements inside iframes this round.

## As built

Spike (task 1.1, real DevTools over CDP, headless Chrome):

- `getResources()` lists one `document` entry per frame, iframes first: `http://localhost:4173/`, `http://localhost:4174/`, `http://localhost:4173/frames.html`.
- `inspectedWindow.eval(expr, { frameURL })` reaches both the same-origin and the cross-origin (4174) iframe. An unknown URL fails with `{ code: 'E_NOTFOUND', isError: true }`; that is the "frame gone" signal.
- DevTools matches `frameURL` against the frame's current URL, which follows pushState and hash changes, while `getResources()` keeps the URL the document loaded with.
- `$0` in the top frame also sees an element selected inside a same-origin iframe (its `ownerDocument` is the iframe's). A cross-origin iframe has its own `$0`, and the top frame's is empty then.

Changes from the plan:

- **The Elements sidebar follows the selected element into its frame** (user decision). The debug host asks the top frame for `$0`'s document; if `$0` is empty there it asks each other document. It then sends `au-devtools:frame` with `surface: 'sidebar'` and re-reads detection. `FrameSelectMessage` therefore carries `surface: 'panel' | 'sidebar'`, and the DevTools page keeps one frame per surface: it streams and applies the stored settings in the frames of the surfaces shown so far (the top frame when none was shown), and turns both off in a frame no surface uses any more. Top navigation resets both to the top frame.
- **The probe** reads `h.version` and the running `apps` (v1 has no `apps` entries, so a version counts as one app) and also returns the current URLs of same-origin child frames. Candidates are the documents, those URLs and the selected frame's current URL; a failed probe with the top frame's origin is dropped. `InspectedFrame` gained `title` (the full URL).
- **Receiver filter** also remembers the frame id of the first accepted batch and then takes `sender.url` as the new frame URL, so evals keep working after the iframe app navigates.
- **Switching** hides and re-mounts every tab (`tabsShown`) instead of running the navigation path, because the Router, Services and Profiler tabs do not reload on navigation.
- **Frame gone** announces after the switch (the top frame's detection notice would otherwise replace it) and lists the frames again.
- **Detection**: only top-frame `aureliaDetected` messages mark the page detected; before, an iframe app made a page without its own app look detected.
- **The Frame select sits before the picker** (with the toolbar actions), not before the gear.
- **Aurelia 1**: `frames-v1.html` in the v2 fixture embeds the v1 server (4175); no v1 fixture change was needed.

Known gaps (backlog #31): a cross-origin iframe whose URL changed before discovery is listed as "(cannot inspect)" (the content script could report frame URLs instead); same-URL iframes; `about:blank` and `srcdoc` frames; Open in Aurelia panel from the sidebar when the panel is on another frame.
