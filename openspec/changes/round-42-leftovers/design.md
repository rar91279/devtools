## Context

Round 42 QA report (QA commit `99629a75`) and code read on 2026-12-14 at `32403413`:
- After a new document, `PanelApp.onInspectedPageNavigated` runs the shell listeners (the Components tab's `onPageNavigated`: `startRestore`, `scheduleReload(NAVIGATION_RETRY_MS)`), then `clearSelection()` and `void refreshFrames()` (`src/panel/panel-app.ts`).
- Since `0007ce0d`, `refreshFrames` calls `componentsTab.onFramesChanged()` whenever `JSON.stringify(frames)` differs from the last list. On a page without iframes the list is the top frame only, but its `title` (from `getResources`) and `apps` change while the new document loads. `onFramesChanged` calls `scheduleReload(0)`, which also replaces the pending navigation retry timer (one `treeTimer`).
- `loadComponentTree` (`src/panel/tabs/components-tab.ts`) awaits `Promise.all` over the top read, the frame hosts and the expanded frames, then applies the answer. It has no sequence check: two reads in flight are applied in the order their answers arrive.
- `finishRestore` selects the restored row with `selectTreeNode`; a later `applySnapshot` re-derives `selectedPath` but never selects again.
- `SELECTION_FRAME` (`src/sidebar/sidebar-debug-host.ts`) names a same-origin iframe by its navigation entry's URL ("DevTools finds a frame by the url it loaded", round 32). `evalAt` marks a frame gone on `E_NOTFOUND` (outside probes) and `evalIn` then drops the selected frame (`onSelectedFrameGone`).
- `listFrames` probes the loaded documents and the current URLs of same-origin child frames (`FRAME_PROBE` `frames`) and drops a same-origin URL whose probe fails, so the panel lists a moved frame at whichever URL DevTools answers.
- `selectTreeNode` ends a running restore. After a navigation the tree still shows the previous document's rows until the first new read (`NAVIGATION_RETRY_MS`), and `aui-N` ids restart per document.

## Goals / Non-Goals

**Goals:**
- A reload keeps the restored row selected (30/30 on both fixtures, as on `fe157ce1`).
- The Elements pane shows the component of an element in a same-origin iframe after `pushState`, whichever URL DevTools tracks it at (`iframe-apps-devtools` 30/30).
- Know whether the panel drops the first click after a navigation; if it does, keep the click.
- No extra eval per tree read on a page without iframes, against `fe157ce1`.

**Non-Goals:**
- The host-permission prompt and its notices (user: keep as built).
- Same-URL and `about:blank`/`srcdoc` frames (closed as not buildable, round 42).
- Any new feature.

## Hypotheses

Each is checked first with a temporary log in the failing e2e (not committed): per tree read its start number, the number applied, the `user-card` ids in it, `selectedKey` after it, and every `onInspectedPageNavigated`, `refreshFrames` and `selectTreeNode` call with a timestamp.

Defect 1:
- H1 (lead): overlapping tree reads land out of order. The extra read from `onFramesChanged` overlaps the navigation retry and the tree-changed reads; an earlier read with a partial tree (the second `user-card` not composed yet) answers after the read that let the restore finish, replaces the snapshot, and the restored id is no longer in the tree. An idle page sends no further tree-changed, so the row never comes back. Expected log: an applied read number lower than one applied before it, right after "Selected user-card again".
- H2: `onFramesChanged`'s `scheduleReload(0)` replaces the navigation retry timer, so a retry is spent before the new app composed and the restore runs against a partial tree. Expected log: a read at 0 ms after the navigation that finds no app.
- H3: the shell key and the tree choice disagree: the pick answer for the restored id arrives after a `clearSelection` (a late `refreshFrames` or `followFrame`), so `selectedKey` falls back to a null shell key. Expected log: `clearSelection` after `selectTreeNode` of the restore.

Defect 2:
- H4 (lead): Chrome moves the iframe to its `pushState` URL in DevTools' frame tree (QA: 4 of 4 failing runs), so the eval at the loaded URL answers `E_NOTFOUND`, the frame is marked gone and the pane shows nothing.
- H5: a hook batch from the frame re-keys the pane's selected frame to `sender.url` (`fromSelectedFrame`), a URL DevTools does not answer at. Expected log: `selectedFrame` changing after the first answer.

Watch:
- H6: the click lands on a row of the previous document's tree before the first new read. `selectTreeNode` ends the restore and asks for an old id that the new document does not have (or that names another component), so nothing stays selected. This is a product defect: the user clicked a visible row.
- H7: the tree renders again between the eval that reads the row id and the eval that clicks (two evals in the old test), so the click hits no row. A test race only.

## Decisions

D1. Latest tree read wins (H1). `loadComponentTree` takes a read number when it starts; an answer whose number is not the latest started is dropped before it touches any state (`busy` stays until the latest answers). One integer per read, no extra eval. Built when the log confirms H1; the unit test is written either way, since out-of-order answers are possible in every case.

D2. Frame list changes read the tree only when the frame rows change (H2, and goal "no extra eval"). `onFramesChanged` compares the listed frames (`listedFrames`: URL, label, version, inspectable) with the last ones and calls `scheduleReload` only when they differ; it never shortens a pending timer. On a page without iframes a reload then reads the tree only through the navigation retry and tree-changed, as on `fe157ce1`.

D3. If the log shows H3 instead, the restore's `selectTreeNode` runs after the panel's `clearSelection` of the navigation and `followFrame` keeps a tree choice of the top frame; the developer records the log in Results and the Project Owner confirms before building.

D4. Both URLs for a same-origin iframe (H4). `SELECTION_FRAME` returns the loaded URL and the current URL. `selectionFrame` asks the loaded URL first as a probe (no gone mark), then the current URL, and uses the first that answers; a cross-origin frame keeps the per-document search. When an eval in the pane's selected frame answers `E_NOTFOUND`, the pane resolves the frame of `$0` once more before it falls back to the top frame. Open in Aurelia panel sends the URL that answered; the panel's frame list already keeps only the URL DevTools answers at, so the keys match.

D5. If the log shows H5, `fromSelectedFrame` keeps the selected frame URL that answers and only records `sender.frameId`.

D6. A click on the previous page's tree is kept (H6). From a new document until the first new tree is applied, the tree is marked as the previous page's. A row click then does not end the restore: it replaces the restore path with the clicked row's path, so the first new tree with that path selects it (announced "Selected <name>"), and no reload note is shown. A click on the new tree still ends the restore (spec "User selects first"). If the log shows H7 only, D6 is not built, its delta requirement is removed, `e52d51e9` stays and the watch is closed as a test race.

D7. Measurements. Evals per tree read and tree read time on the v2 `index.html` (no iframes): an opt-in test `TREE_MEASURE=1` (`e2e/tests/tree-read-measure-devtools.spec.ts`) wraps `chrome.devtools.inspectedWindow.eval` in the panel page, triggers 20 tree reads with the fixture's add-user button, and prints evals per read and the median time from the tree-changed batch to the rendered row. Run 5 times per build, interleaved with the `fe157ce1` build (built from `git archive fe157ce1` in `C:/tmp/r43-base`, the spec copied in, `node_modules` as a junction removed with `rmdir` afterwards; never a worktree). Pass: the same evals per read and medians inside run noise. The other parts of `merged-frame-tree` 1.1 are closed with existing numbers: `hook.js` 235,871 bytes at `fe157ce1` and 237,694 at the round 42 QA, the idle cost from the round 42 QA A/B; `frames.html` and the Components mount time have no comparable baseline (the Frame select read one frame at a time and remounted every tab), so they are recorded as not comparable. `plugin-extras-b` 1.1 and 5.2 cite the round 42 QA A/B against `fe157ce1` (6 runs each, alternating), which covers idle and Timeline on both fixtures and `hook.js` bytes.

## Risks / Trade-offs

- D1 drops a slower answer even when it is newer data than nothing; the latest read always answers, so the tree only lags by one read.
- D2 removes a tree read the round 42 build made on every frame-list change with no iframe rows; a top-frame app that appears later still sends tree-changed (and the navigation retry covers a hook that installs late).
- D4 adds a probe eval per selection in a same-origin frame that moved with `pushState` (two when DevTools tracks it at the new URL); other frames cost nothing extra.
- D6 makes a click during the first few hundred milliseconds after a reload select the clicked component on the new page by its path; if the path is gone, the reload restore's ancestor rule and note apply.

## Results

Diagnosis (temporary log in the panel and pane builds, not committed):
- Defect 1, `keep-selection-devtools` "a reload keeps the second user-card selected" x30 on Aurelia 1 at `8ad126c0`: 4 failures. In every failing run `onFramesChanged` read the tree 15-20 ms after the navigation (the top frame's entry changed), the restore finished on that read at about 430 ms, and DevTools' own pick of the new page (`followShell`, shell key of the root) arrived 20-50 ms later and dropped the tree choice. No answer was applied out of order (H1 not seen) and no `clearSelection` came after the restore (H3 not seen): H2, with the late Elements pick as the step that drops the row. In the passing runs the restore ran on the navigation retry at about 800 ms, after that pick. D2 restores that timing; D1 was built as well, as the design said, since overlapping reads remain possible. D3 not needed.
- Defect 2, `iframe-apps-devtools` "Open in Aurelia panel in the Elements pane" x12 with D4 and its log: DevTools tracked the frame at the `pushState` URL in 4 of 12 runs (`getResources` listed `http://localhost:4173/moved`, the loaded URL answered `E_NOTFOUND`); the pane took the current URL in those runs and the loaded URL in the other 8. No hook batch re-keyed the frame (H5 not seen). H4 confirmed. The test now inspects the element at the URL DevTools answers (`inspect()` answers `E_PROTOCOLERROR` where the frame is found, `E_NOTFOUND` where it is not) and expects the pane at that URL. D5 not needed.
- Watch, `site-access-devtools` Aurelia 2 with the single click x16 after D1/D2: 16 of 16 lost the click. The click landed 40-55 ms after the navigation on the previous page's tree (the row existed, `selectTreeNode` ran), DevTools' pick of the new page (`followShell`, no component) then dropped the tree choice, and the first new tree came with the navigation retry at about 1160 ms. H6 confirmed, H7 not seen (the clicked row was in the DOM every time). Before D2 the extra frame-list read made the new tree arrive earlier, so the click hit it in 5 of 8 runs. D6 built; `e52d51e9`'s retry reverted.

After the fixes (final build):
- `keep-selection-devtools` "a reload keeps the second user-card selected" x30: Aurelia 1 30/30, Aurelia 2 30/30.
- `iframe-apps-devtools` "Open in Aurelia panel in the Elements pane" x30: 30/30 (`frames.html` is the only fixture page with a same-origin iframe, so there is no Aurelia 1 run of it).
- `site-access-devtools` Aurelia 2 with the single click x16: 16/16.
- D4 costs one probe eval per selection in a same-origin frame whose current URL differs from its loaded one, and a second when DevTools tracks it at the current URL; frames without `pushState` cost nothing extra.
- D6 behaves like the reload restore when the clicked path is not on the new page: the closest ancestor after 5 s with its note, or nothing.
- Measurements (5.1): `TREE_MEASURE=1` (`e2e/tests/tree-read-measure-devtools.spec.ts`), 5 runs per build interleaved with the `fe157ce1` build (from `git archive`, no worktree), 20 add-user tree reads per run on the v2 `index.html`: inspectedWindow evals in the window around each read, median 2 in every run of both builds (45 per run for both, once 46 on the new build); median click-to-row time 359-361 ms on the new build against 359-362 ms on `fe157ce1`. No extra eval per tree read and no rise beyond noise. `hook.js` 235,871 bytes at `fe157ce1`, 237,694 at the round 42 QA; idle cost from the round 42 QA A/B (v2 idle 4.8-6.0 / 4.6-5.3 ms, v1 2.8-3.0 / 2.8-3.0, ranges overlap). `frames.html` and the Components mount time have no comparable baseline (the Frame select read one frame at a time and remounted every tab), so they are recorded as not comparable.
