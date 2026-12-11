## Why

Two of the iframe gaps of backlog #77 can be closed without a new permission or a cost on every page. An Aurelia app in a cross-origin iframe that redirected or called `pushState` after it loaded (the usual router start) is listed "(cannot inspect)" though it works: the panel probes the URL the frame loaded, and only same-origin frames report their current URL. And **Open in Aurelia panel** in the Elements pane does nothing useful when the panel inspects another frame, because its message carries no frame. The guide lists both as Known limitations.

Roadmap feature id: `iframe-gaps` (roadmap "Next: round 32", item 3, closes #77 parts 1 and 4). Dependencies: after item 0; touches no hook code. #77's other parts (same-URL frames, `about:blank`/`srcdoc`, a merged tree) are not built and are proposed for closing.

## What Changes

- On a page with more than one document, the panel asks the tab's frames once per frame list for their current URL; only frames where the extension detected Aurelia answer. Those URLs are probed as well, so a moved cross-origin frame is inspectable and labelled by its current host and path.
- **Open in Aurelia panel** in the Elements pane sends the pane's frame; the panel switches its Frame select to that frame (with the "Inspecting …" announcement) and selects the component, or says "This component is in a frame the panel cannot inspect." as today.
- The guide's Known limitations lose the two lines for these gaps; the same-URL and `about:blank`/`srcdoc` lines stay.

Aurelia 1: frame discovery and Open in panel are shared code; the moved-frame case runs once on `frames-v1.html`, which embeds the v1 fixture (4175), and the existing iframe e2e runs too.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `frame-selection`: ADDED "Frames found at their current URL".
- `elements-sidebar`: ADDED "Open in Aurelia panel across frames".

## Impact

`src/contentscript/contentscript.ts` (answers the frame URL request), maybe `src/background/background.ts` (relays the request to the tab's frames), `src/sidebar/sidebar-debug-host.ts` (`listFrames`, `openPanel`), `src/shared/types.ts` (`FrameUrlRequest`, `FrameUrlReport`); unit tests; `e2e/tests/iframe-apps-devtools.spec.ts`; `docs/user-guide.md` (Apps in iframes, Known limitations), Antora `components.adoc` (Apps in iframes), `elements-pane.adoc`, `troubleshooting.adoc`. No permission, no manifest change, no hook code, no pre-hook byte. Frame listing waits up to 150 ms only on pages with iframes: measured.
