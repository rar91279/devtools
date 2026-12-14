# Tasks

TDD: the failing test first in each group. Re-grep every line reference before editing. Developers run only the touched spec files (`bun test <files>`, targeted e2e) and `bun run lint` (zero warnings); QA runs the full suite once at the end. E2E headless, never `HEADED`, never ports 4180/4181; `scrollIntoViewIfNeeded` before mouse-based picks; rebuild a changed fixture before e2e (v2 `dist` and `dist-prod`). Never assert DOM elements with `toBe`/`toEqual`. Pre-hook unchanged (3753 bytes, at most 3840); `manifest.json` and `package.json` unchanged; no new dependency; no `chrome.debugger`; no lockfile with `private-registry.example`. Never a git worktree. Aurelia 1 first where a check runs on a fixture. Commit each finished task.

## 1. Diagnose (no product change)

- [x] 1.1 Defect 1: add the temporary log of design "Hypotheses" to the panel build, run `keep-selection-devtools` "a reload keeps the second user-card selected" with `--repeat-each=30` (Aurelia 1 first) until at least 2 failures are logged; record which of H1-H3 the failing runs show in design Results. Remove the log.
- [x] 1.2 Defect 2: the same for `iframe-apps-devtools` "Open in Aurelia panel in the Elements pane" (`--repeat-each=12`): log the URL `SELECTION_FRAME` returns, the `frameURL` of each pane eval with its exception code, `selectedFrame` after each hook batch; record H4/H5 in Results. Remove the log.
- [x] 1.3 Watch: run `site-access-devtools` Aurelia 2 with the single click of `85ad9c14` (the retry of `e52d51e9` taken out locally) `--repeat-each=16`, logging per click the clicked id, whether `selectTreeNode` ran, whether that id is in the next applied tree, and the time since `onInspectedPageNavigated`; record H6/H7 in Results. Remove the log.

## 2. Latest tree read wins (defect 1)

- [x] 2.1 Failing unit test (`tests/components-tab*.spec.ts`): with a reload restore of the second `user-card` running, a later tree read (both cards) answers first and finishes the restore, then an earlier read (one card) answers; the second card row stays `aria-selected="true"` and `selectedKey` keeps its id.
- [x] 2.2 D1 in `loadComponentTree`; 2.1 passes, the existing restore and frame-row tests still pass.
- [x] 2.3 Failing unit test: `onFramesChanged` after a frame list that differs only in the top frame's title or apps starts no tree read and leaves a pending navigation retry timer as it was; a new or removed frame row still reads the tree.
- [x] 2.4 D2 in `onFramesChanged`; 2.3 passes.
- [x] 2.5 not needed (log: H2, see design Results) If 1.1 showed H3: D3 after the Project Owner's confirmation, with its own failing test first; otherwise mark "not needed (log: <H>)".
- [x] 2.6 `keep-selection-devtools` "a reload keeps the second user-card selected" `--repeat-each=30` on each fixture (Aurelia 1 first): 30/30 each.

## 3. Elements pane after pushState (defect 2)

- [x] 3.1 Failing unit tests (`tests/sidebar-debug-host.spec.ts`): `SELECTION_FRAME` returns the loaded and the current URL; the pane's frame is the loaded URL when DevTools answers there; when the loaded URL answers `E_NOTFOUND` and the current URL answers, the pane's frame is the current URL, the loaded URL is not marked gone and the open-panel message carries the current URL; an `E_NOTFOUND` in the selected frame resolves the frame of `$0` once before falling back to the top frame.
- [x] 3.2 D4 in `SELECTION_FRAME`, `selectionFrame` and the `evalIn` gone path; 3.1 passes.
- [x] 3.3 not needed (log: H4 only) If 1.2 showed H5: failing test, then D5 in `fromSelectedFrame`; otherwise mark "not needed".
- [x] 3.4 `iframe-apps-devtools` "Open in Aurelia panel in the Elements pane" `--repeat-each=30` on each fixture (Aurelia 1 first): 30/30; the log of 1.2 (re-added locally, not committed) shows at least one run with DevTools at the `pushState` URL, or Results says none occurred.

## 4. Click on the previous page's tree (watch)

- [x] 4.1 If 1.3 showed H6: failing unit test: after a new document and before the first new tree, a click on the old `user-card` row replaces the restore path; the new tree with new ids selects the new `user-card` row and shows no reload note; a click after the first new tree ends the restore (spec "User selects first" still passes).
- [x] 4.2 If H6: D6 in `selectTreeNode` and the restore; 4.1 passes; `site-access-devtools` back to a single click (revert the retry of `e52d51e9`) and 16/16 on Aurelia 2.
- [x] 4.3 not needed (log: H6) If 1.3 showed H7 only: remove the "Click on the previous page's tree" requirement from this change's delta, keep `e52d51e9`, and record the watch as a test race in Results and the backlog.

## 5. Measurements

- [x] 5.1 D7: the opt-in `TREE_MEASURE=1` test; 5 runs on the last commit of groups 2-4 interleaved with 5 on the `fe157ce1` build in `C:/tmp/r43-base`: evals per tree read and median tree read time on the v2 `index.html`; numbers in this design's Results and in `merged-frame-tree` design Results. Remove `C:/tmp/r43-base` (junctions with `rmdir` first).
- [x] 5.2 not needed (same evals per read, medians inside noise) If 5.1 shows an extra eval per read or a median outside run noise: find it and fix it (failing test first) before group 6.

## 6. Close the round 42 changes

For each change: tick its open tasks with the note given here; confirm every delta requirement is in its main spec (re-grep; the four were synced in `b3ac69a7`, `fbf8d6f8`, `58f6afd5`, `7a65dbae` and `69ea74bd`); `openspec archive <id> --yes --skip-specs`; one commit per change; then close its backlog rows (append "Closed 2026-12-.. (round 43, archived in <hash>)").

- [x] 6.1 `audit-leftovers` (first-audit 17, 19, 20; `1a3761f7` to `b3ac69a7`; review: approve, 2 findings, none actionable; round 42 QA item 1 passed). No open task. Archive; close the audit 17, 19 and 20 rows.
- [x] 6.2 `plugin-extras-b` (#85 value editing and Timeline layers; `8ae51aa9` to `fbf8d6f8`; review: approve, 4 findings, none actionable). Tick 1.1 and 5.2 with the round 42 QA A/B against `fe157ce1` (6 runs each, alternating; v2 idle 4.8-6.0 / 4.6-5.3 ms, Timeline 7.9-8.6 / 7.8-8.4; v1 idle 2.8-3.0 / 2.8-3.0, Timeline 6.4-6.9 / 6.2-6.9; ranges overlap; `hook.js` 235,871 bytes at `fe157ce1`, 237,694 at the round 42 QA); numbers in its design Results. Archive; close the two built parts of the "#85 rest" row (the npm helper part stays open).
- [x] 6.3 `optional-host-permissions` (the host_permissions row; `1a40ef68` to `58f6afd5`; review: approve, 3 findings, none actionable). Tick 3.1-3.4 and 4.1-4.2 as "not built by user decision (2026-12-14, "keep host permissions as built"): spike (c) found that Chrome counts the content scripts' `<all_urls>` match as site access for the extension pages, so a request would gate nothing"; one line in its design Results. Archive. Its backlog rows were closed in round 43 planning.
- [x] 6.4 `merged-frame-tree` (#77 rest, merged tree; `220080b1` to `71940dc0`; review: changes, 6 findings, 2 actionable, fixed in `69ea74bd` and `71940dc0`; QA defects fixed in groups 2-3 of this change). Tick 1.1 and 6.1 with the numbers of 5.1 and the existing numbers of design D7. Archive after groups 2-5; close the "#77 rest" row.
- [x] 6.5 `openspec validate --all --strict` after the archives.

## 7. Close this change

- [x] 7.1 Sync this change's delta into `openspec/specs/component-tree-ui` and `openspec/specs/frame-selection`; guide and Antora only if user-visible text changed (the iframe limits in the guide name the `pushState` case: re-grep). `openspec validate round-42-leftovers --strict` and `openspec validate --all --strict`.
- [x] 7.2 (self-review, no separate reviewer: no should-fix finding) Senior Engineer code-quality review; fix should-fix findings.
- [x] 7.3 (prehook 3753 bytes, hook.js 237,694, manifest unchanged, no web_accessible_resources) `bun run build`; `dist/build/prehook.js` at most 3840 bytes; `dist/build/hook.js` under the bar (249,800); `dist/manifest.json` as built in round 42 and no `web_accessible_resources`. `round-42-leftovers` itself is archived in round 44 after its QA.
