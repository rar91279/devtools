## Why

Micro-frontends and embedded widgets often run an Aurelia app inside an iframe. The pre-hook already runs in every frame (`all_frames: true`) and records those apps, but every `inspectedWindow.eval` targets the top frame and the stream receiver drops batches whose `frameId` is not 0, so the panel shows "No Aurelia application detected" or only the top app. The user picked `iframe-apps` as item 6 of round 6.

Roadmap feature id: `iframe-apps` (roadmap "Next: round 6", item 6; Angular analysis A14; deferred-analysis "A14 iframe-apps"; backlog next-round #31).
Dependencies: `page-prehook` (apps per frame), `hook-event-stream` (receiver filter), `devtools-panel` (toolbar), every tab through the debug host's eval path; architecture §5 already names the upgrade path ("per-frame hook injection via `eval(..., { frameURL })`").

## What Changes

- The debug host targets one frame at a time: every `inspectedWindow.eval` goes through one helper that adds `{ frameURL }` when an iframe is selected.
- Frame discovery: documents from `chrome.devtools.inspectedWindow.getResources()` (and `onResourceAdded`), each probed once with a small eval in that frame that reads the pre-hook's `apps`. No polling, no new permission.
- A **Frame** select in the panel toolbar, shown only when an iframe has an Aurelia app: "Top frame" plus one option per Aurelia frame. Switching re-installs the hook in that frame through the devtools page, moves streaming and stored settings (performance track, update highlighting) there, and reloads every tab as after a navigation.
- The stream receiver accepts batches from the selected frame (matched by `sender.url`) instead of only `frameId === 0`.
- Overlay, picker, Reveal in Elements, Open in Sources and selection sync run inside the selected frame because the hook and `inspect()` run there.
- The v2 fixture gets `public/frames.html` with a same-origin iframe (`/`) and a cross-origin iframe (`http://localhost:4174/`).
- Aurelia 1 and 2: both, the pre-hook records both.

Out of scope: a merged multi-frame tree, the Elements sidebar following elements inside iframes (it stays on the top frame; documented), `about:blank` and `srcdoc` frames, workers, popups, telling apart two iframes with the same URL.

## Capabilities

### New Capabilities
- `frame-selection`: discovery, the Frame select, switching, per-frame hook install, failure states and copy.

### Modified Capabilities
- `hook-event-stream`: "UI accepts batches only from the inspected tab's top frame" becomes "... from the selected frame".

## Impact

- UI: `src/sidebar/sidebar-debug-host.ts` (one `evalIn` helper used by all eval sites, `listFrames`, `selectFrame`, receiver filter), `src/sidebar/devtools-shell.ts` and `src/panel/panel-app.ts|html` (Frame select, reload on switch), `src/devtools/devtools.ts` (install the hook, streaming and prefs in a given frame on `au-devtools:frame`).
- Shared: `src/shared/types.ts` `iframe-apps` block.
- Fixture: `e2e/fixtures/aurelia-app/public/frames.html`.
- Tests: `tests/sidebar-debug-host.spec.ts` (every eval carries `frameURL`, filter), `tests/devtools.spec.ts`, `tests/panel-app.spec.ts`; e2e `e2e/tests/iframe-apps-devtools.spec.ts` (real DevTools over CDP, because `frameURL` evals need DevTools).
- No new dependency or permission (architecture §12 R6-6).
