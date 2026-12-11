# Tasks

TDD: write the failing test or the baseline measurement first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181; rebuild a changed fixture (`dist` and `dist-prod`) before e2e. Never assert DOM elements with `toBe`/`toEqual`. The pre-hook stays byte-identical (3753 bytes); `manifest.json` unchanged.

## 1. Baseline and checks

- [x] 1.1 On the starting commit: Frame select listing time on `frames.html` (median of 7); number in `design.md` Results.
- [x] 1.2 Check on `frames.html` in real DevTools: may the panel page call `chrome.tabs.sendMessage` (D1); do reports from the cross-origin frame carry `sender.tab.id`; does `inspectedWindow.eval` with `frameURL` find the cross-origin frame at a `pushState`d URL. Record in Results.

## 2. Frame URL reports

- [x] 2.1 (Rebuilt after 1.2, see design Results: label by the probed URL, pane names a same-origin frame by its navigation entry.) Failing unit tests: the content script answers a request with its `href` and version only when a version was detected; `listFrames` with document `http://localhost:4174/` failing its probe and report `http://localhost:4174/moved` passing lists one inspectable frame labelled `localhost:4174/moved` and no "(cannot inspect)" row; a report from another tab is ignored; one document sends no request; reports after 150 ms are ignored.
- [x] 2.2 (Not needed after 1.2; built the label and `SELECTION_FRAME` fix instead.) `FrameUrlRequest`, `FrameUrlReport` in `types.ts`; the content script answer (D2); the request (and the relay in `background.ts` if 1.2 says so) and the gathering in `listFrames` (D1, D3).

## 3. Open in panel across frames

- [x] 3.1 Failing unit tests: `openPanel` from the Elements pane in a frame sends that `frameUrl`, from the top frame `null`; from the panel no `frameUrl`.
- [x] 3.2 `openPanel` (D4).

## 4. E2E

- [x] 4.1 `frames.html`: before DevTools opens, `pushState` the cross-origin frame (4174) to another path; the Frame select lists it at its new path and choosing it loads the tree.
- [x] 4.2 `frames.html`: with the panel on the top frame, select an element inside the same-origin iframe's `user-card` in Elements and press Open in Aurelia panel; the panel's Frame select shows that frame and the component row is selected.
- [x] 4.3 `frames-v1.html` (embeds the v1 fixture, 4175): the `pushState` case once; `iframe-apps-devtools.spec.ts` in full.

## 5. Docs and close

- [x] 5.1 Guide Apps in iframes and Known limitations (drop the changed-URL and Open in panel lines; keep same-URL and `about:blank`/`srcdoc`); Antora `components.adoc`, `elements-pane.adoc`, `troubleshooting.adoc` the same.
- [x] 5.2 Re-measure 1.1; `dist/build/prehook.js` byte-identical; numbers here and in `design.md`.
- [x] 5.3 `openspec validate iframe-gaps --strict`.
- [x] 5.4 Senior Engineer code-quality review; fix should-fix findings. Ticked at archive: the review ran as the round 32 workflow step after the item, and the round 32 QA passed this item.
- [x] 5.5 `bun run build` so `dist/` is current.
