# Tasks

TDD: the failing test first in each group. Re-grep every line reference before editing. Developers run only the touched spec files (`bun test <files>`, targeted e2e) and `bun run lint` (zero warnings); QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181; `scrollIntoViewIfNeeded` before mouse-based picks; rebuild a changed fixture before e2e. Never assert DOM elements with `toBe`/`toEqual`. Pre-hook unchanged (3753 bytes, at most 3840); `hook.js` under its bar; `manifest.json` and `package.json` unchanged; no new dependency or permission. Never a git worktree. Aurelia 1 first (`frames-v1.html` before `frames.html`). When CSS changes, run `tests/spacing.spec.ts` and `tests/styles.spec.ts`. Commit each finished group.

## 1. Baseline

- [ ] 1.1 (left for QA: needs the starting commit built, see design Results) On the starting commit: evals per tree read and tree read time on the v2 `index.html` (no iframe) and on `frames.html` (frame selected), Components tab mount time, `hook.js` bytes, recording cost idle (`HOOK_MEASURE=1`, 3 runs); numbers in `design.md`.

## 2. Hook and debug host

- [x] 2.1 Failing unit tests: `getFrameHosts()` lists each iframe's resolved `src` and owner id (or `null`) on both versions' controller shapes; the debug host reads a tree in a given frame through `evalAt`; no frame document means no probe and no `getFrameHosts` eval.
- [x] 2.2 D2 in `src/hook/` (wired in `install.ts`), `readTree(frameURL)` in `sidebar-debug-host.ts`; 2.1 passes.
- [x] 2.3 Failing unit tests (`devtools.ts`): the panel's read set (top, expanded frames, selection frame, at most 8) gets streaming and settings; a frame leaving the set is turned off; the Elements pane frame is kept.
- [x] 2.4 D3 streaming part in `src/devtools/devtools.ts` and the frame message; 2.3 passes.
- [x] 2.5 Failing unit tests (debug host): batches from every frame the panel reads are accepted and passed with their frame; tree-changed of a frame updates only that frame row; the Elements pane still accepts one frame.
- [x] 2.6 Batch routing in `sidebar-debug-host.ts`; 2.5 passes.

## 3. Frame rows

- [x] 3.1 Failing unit tests (components tab and tree view): frame rows placed under the owner or at the top level, label, title, badge, "(cannot inspect)", the cap of 8 with "<n> more frames not listed", collapsed by default and expanded when the top frame has no app, lazy read on expand, keys `aui-N@<url>`, search over loaded rows only.
- [x] 3.2 D1, D3 and D4 in `components-tab.ts|html` and `tree-view.*`; 3.1 passes; the existing components-tab and tree-view tests pass unchanged.

## 4. Selection, other tabs, frame gone

- [x] 4.1 Failing unit tests: selecting `aui-3@<url>` calls `selectFrame(url, 'panel')` without unmounting Components and selects `aui-3` there; other tabs mount again on a frame change; the "App in" label and announcement; a gone frame selects the top frame's first component and announces "The frame of the selected component is gone."; navigation clears frame rows.
- [x] 4.2 D5, D6 and D8 in `panel-app.ts|html`, `devtools-shell.ts`; remove the Frame select and its CSS; 4.1 passes.
- [x] 4.3 Failing unit tests: the Elements pane link text and `focus: 'frame'` focusing the first frame row; Open in Aurelia panel with `frameUrl` expands that row and selects `aui-N@<url>`.
- [x] 4.4 D7; 4.3 passes.

## 5. E2E

- [x] 5.1 Rewrite `e2e/tests/iframe-apps-devtools.spec.ts` for frame rows: discovery, top frame without an app, inspect and edit and highlight in the same-origin iframe, cross-origin iframe, moved frame, frame removed, Elements pane link and Open in Aurelia panel; `frames-v1.html` first, then `frames.html`. Update the frames part of `navigation-recovery-devtools.spec.ts` and any spec that used the Frame select (re-grep `Frame`).
- [x] 5.2 One check on the v2 `index.html` that no frame row and no extra eval appear.

## 6. Close

- [ ] 6.1 (left for QA, see design Results) Re-measure 1.1 on the last commit, interleaved with the starting build: no extra eval and no rise beyond noise on `index.html`; numbers in `design.md`.
- [x] 6.2 Guide "Apps in iframes" (frame rows, lazy read, cap, "App in" label, limits: same-URL frames and `about:blank`/`srcdoc` frames are not listed), the Elements pane text and the Antora components and elements pages; docs screenshots that showed the Frame select; `docs/team/architecture.md` replaces R6-6 with this decision; at the archive, the `frame-selection` Purpose line no longer names the Frame select.
- [x] 6.3 `openspec validate merged-frame-tree --strict`.
- [x] 6.4 Senior Engineer code-quality review; fix should-fix findings.
- [x] 6.5 `bun run build`; pre-hook at most 3840 bytes; `hook.js` under the bar.
