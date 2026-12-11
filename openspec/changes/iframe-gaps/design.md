# Design

## Context

HEAD `d2340510` (names binding, lines not). `sidebar-debug-host.ts` `listFrames` (:454-475) returns the top frame alone when `pageDocuments()` (:237-243, `getResources` documents at the URL each frame loaded) has fewer than two entries (:456); else it builds `candidates` (:460) from those documents, the top frame's same-origin `frames` read by `FRAME_PROBE` (:202-209) and the selected frame, and probes each with `evalAt(url, FRAME_PROBE)`; a failed cross-origin probe is listed "(cannot inspect)" (:467). `evalAt` (:509) is the one `inspectedWindow.eval` call and addresses a frame only by `frameURL`. `fromSelectedFrame` (:527-535) already relies on DevTools finding a frame by its current URL. Every frame runs `detector.ts` and `contentscript.ts` (`manifest.json` `all_frames: true`); the detector sets `__AURELIA_DEVTOOLS_DETECTED_VERSION__` in the isolated world the content script shares. `background.ts` sends to a tab's content scripts with `chrome.tabs.sendMessage(tabId, …)` (:36). `openPanel` (:432-434) sends `OpenPanelMessage` without `frameUrl`; `panel-app.ts` `onOpenPanel` (:404-413) switches frames through `enterFrame` (:160-170) when a message has one, as for the Console's `inspectAurelia` (`devtools.ts` :556). `OpenPanelMessage.frameUrl` exists in `types.ts`.

## Decisions

**D1 Request.** `FrameUrlRequest { type: 'au-devtools:frame-url-request'; tabId: number }` goes to every frame of the inspected tab through `chrome.tabs.sendMessage(tabId, request)` (all frames by default). The first task checks whether a DevTools extension page may call `chrome.tabs.sendMessage`; if not, `background.ts` relays a runtime message of the same type next to :36.

**D2 Report.** `contentscript.ts` answers only when `__AURELIA_DEVTOOLS_DETECTED_VERSION__` is set: `chrome.runtime.sendMessage({ type: 'au-devtools:frame-url', href: location.href, version })` (`FrameUrlReport`). Frames without Aurelia stay silent.

**D3 Gather.** `listFrames` sends the request only when there are two or more documents, collects reports whose `sender.tab.id` is the inspected tab for at most 150 ms, adds their `href`s (minus the top frame's) to `candidates` and probes as today. A document URL whose frame now reports another URL and fails its probe is dropped when a reported URL of the same origin passed (it is the same frame, moved); other failed probes keep "(cannot inspect)". Labels come from `frameLabel(url)`, so the moved frame reads by its current host and path.

**D4 Open in panel.** `openPanel(componentId, tab, focus)` adds `frameUrl: this.selectedFrame ?? null` when the surface is the Elements pane, so the panel's `onOpenPanel` switches as it does for `inspectAurelia`; the panel surface sends no `frameUrl` (absent keeps the panel's frame).

**D5 Non-goals.** No `webNavigation` permission, no manifest change, no frame ids: of two frames with the same URL Chrome evaluates in the first. No `about:blank`/`srcdoc` frames (content scripts in every blank frame of every page). No merged tree (one frame per surface, R6-6). No change to how the pane follows its selection.

Recorded default (user "proceed", 2026-12-11): the panel asks the tab's frames for their current URL once per frame list on pages with iframes.

## Risks / Trade-offs

- [Replies from out-of-process frames lack `sender.tab.id`] The first task checks it on `frames.html`; without it the report carries `tabId` from the request and is matched on that.
- [`frameURL` does not find an out-of-process frame by its `pushState`d URL] `fromSelectedFrame` assumes it works; the e2e is the check. If it fails, the frame stays "(cannot inspect)" and the guide line stays.
- [150 ms longer frame listing] Only on pages with two or more documents; measured.

## Results

**1.2 checks (real DevTools, frames.html, Playwright's Chromium).** The panel page may call `chrome.tabs.sendMessage` (it resolved). But the premise of D1-D3 does not hold: after the cross-origin (4174) or same-origin (4173) iframe calls `pushState` to `/moved` (before or after the panel opens), `inspectedWindow.eval` with `frameURL: 'http://localhost:4174/'` still answers (with `location.href` `…/moved`), and `frameURL: '…/moved'` fails with `E_NOTFOUND`. A hash change behaves the same (`…/#/x` not found, `…/` found). After `location.replace`, `getResources` lists the new document and DevTools finds it at that URL. `MessageSender.url` of a content-script message after `pushState` is the loaded URL too. So the moved frame was already listed and inspectable, only labelled by its old path; asking the frames for their current URL would have added candidates that fail the probe.

**Built instead (deviation from D1-D3, user default "the panel asks the tab's frames for their current URL" not needed).**
- `listFrames` labels and titles each probed frame by the probe's `href` (its current URL) and keeps the document URL as the frame's `url`. No message, no 150 ms wait, no `types.ts`, content script or background change.
- One real bug found on the way: `SELECTION_FRAME` named a same-origin iframe by `doc.location.href`, its current URL, so after a `pushState` the Elements pane selected a frame DevTools cannot find. It now uses the frame's navigation entry (`performance.getEntriesByType('navigation')[0].name`), falling back to `location.href`.
- D4 as designed: `openPanel` adds `frameUrl: this.selectedFrame` while the surface is `sidebar`.
- The `frames-v1.html` moved-frame e2e also passed on the build before this change (cause not investigated), so on Aurelia 1 it is a regression guard; on `frames.html` it failed before and passes now.

**Measurements.** Frame listing on `frames.html` (7 `listFrames()` calls in the panel, real DevTools): before 4.1 4.7 5.3 **7.5** 7.8 16.6 17.8 ms, after 3.8 4.1 4.7 **5.2** 9.0 9.2 12.4 ms (median in bold; same code path, noise). `dist/build/prehook.js` 3.75 kB, unchanged; `manifest.json` unchanged.
