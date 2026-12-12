## Context

Round 35 is a leftovers round with this one item. Premises as read on HEAD `f8f28b0e` (roadmap "Next: round 35", "Premises checked"):
- The "plugins" screenshot (`e2e/docs/screenshots.spec.ts`, `extensionTest('plugins', ...)`) selects `i18n` on `/forms?plugins` and shoots without starting the watch or opening a dialog. `e2e/tests/plugins-devtools.spec.ts` already drives both: Watch missing keys, then `.nav-forms` gives the `forms.nameHint` row; on Dialogs, `.open-dialog`, Refresh plugin data and the `Close dialog` select.
- `reloadAndProfile` in `e2e/tests/hook-size.spec.ts` polls `#panel-profiler .record-btn` for "Record" with the default 5 s `expect.poll` timeout. The button is inside `<template if.bind="!fileOnly">` (`profiler-tab.html`), so while the panel shows no app the selector finds nothing. The step runs five times per fixture after the Track updates clicks. Which reload fails, and what the panel shows then, has never been logged.
- The real-DevTools measurements load `dist/` (`e2e/helpers/devtools-cdp.ts`), so an A/B swaps whole `dist/` builds.
- `sources-pane` adds one `CustomEvent` per panel or Elements pane selection (`devtools-shell.ts`, `SELECTION_REPORT_EVENT`) and a devtools-page listener that copies two fields. Its own reads run only while the Sources pane is shown.

## Goals / Non-Goals

Goals: the two plugin images show what the round 34 QA asked for; the Aurelia 1 Reload and profile step passes every run; the Track updates watch and the Sources pane selection baseline end with numbers and a verdict.

Non-goals: no backlog row is picked or closed; nothing from "Post-RC1" (plugin value editing, plugin Timeline layers, the merged frame tree, #84, narrower `host_permissions` are not approved). No new UI control.

## Decisions

**D1 Two plugin images.** Close dialog belongs to the Dialogs panel and the missing keys table to the i18n panel, so one image cannot show both. `plugins.png` keeps the i18n panel (the page the Antora text describes first) with the watch on, after `.nav-forms`, and the table's `forms.nameHint` row; then the spec stops the watch so later shots see a plain page. `plugins-dialogs.png` shows Dialogs with `fixture-dialog` open and the Close dialog select and button. Both images get alt text naming what they show. Alternative rejected: a taller panel showing two panels; the Plugins tab shows one panel at a time.

**D2 Reproduce before fixing (b).** A repeat mode (`RELOAD_REPEAT=10`, opt-in with `HOOK_MEASURE`) runs only the Aurelia 1 Reload and profile step and logs per poll: whether the record button exists, its text, the panel's `fileOnly` and detection state, and the profiler status text, plus the index of the failing reload. Candidate causes, in the order checked:
- H1: after a reload the panel shows no app for longer than 5 s on Aurelia 1 (detection again), so the toolbar is hidden; then the fix is in the test (wait for the app's detection before polling "Record") unless the panel is wrongly slow, which is a product defect.
- H2: a late status `poll()` sets the button back to "Stop" after the test's stop click; a product race, fixed in `ProfilerTab` with a failing unit test first.
- H3: the stop click lands during the reload itself, before the panel reattached; a test fix (wait for the new page's detection before stopping).
Whichever holds is fixed test-first: a failing unit test for a product cause, a failing repeat run for a test cause. A product fix that changes visible behaviour gets its delta spec.

**D3 One interleaved A/B for (c).** A = `dist/` built from `8c266079` in a folder outside the repo (`git archive 8c266079`, `bun install`, `bun run build`; never a git worktree), B = HEAD's `dist/`; runs A, B, A, B, A, B in the same hour with `HOOK_MEASURE=1`, swapping `dist/` between runs and rebuilding HEAD's `dist/` at the end. The numbers: Aurelia 1 idle (control) and Track updates, median of 7 per run. Bar: B's median over A's by more than 15% in at least two of the three pairs. Past the bar: a CPU profile of both builds on the same 500 clicks, the cause named, a failing test, the fix, and the A/B again. Below the bar: record and close the watch.

**D4 Selection cost for (d).** An opt-in `SELECT_MEASURE=1` e2e in real DevTools: the panel on `?many=1000`, Components tab, select a far row through the picker (after `scrollIntoViewIfNeeded`), `performance.now` in the panel from the selection click to the next animation frame after the inspector shows the component's name; median of 7 after two warm-ups, three runs, both fixtures. A = `dist/` from `7d9d43a7` (the commit before `sources-pane`), B = HEAD, interleaved in the same hour as D3. Over 15% in most pairs on either fixture is a defect fixed in this item, test-first.

## Risks / Trade-offs

- (b) may not reproduce in ten runs: then the step gets the logging permanently, the poll timeout stays, and the round 35 QA's six runs decide; recorded as not reproduced, not as fixed.
- A/B noise on a busy machine: each pair runs back to back and the bar needs two of three pairs.
- New images add bytes to the docs site only.

## Results

Filled during the build: the (b) cause and fix, the (c) A/B numbers and verdict, the (d) A/B numbers and verdict.

**(b) Aurelia 1 Reload and profile.** `HOOK_MEASURE=1 RELOAD_REPEAT=10` (Aurelia 1 only, ten reloads): 10 of 10 passed, every first poll showed `{"button":true,"text":"Record","fileOnly":false,"detection":"detected"}`, median 1030 ms. The full measure (Aurelia 2, then Aurelia 1 in the same DevTools) failed 1 of 4 runs, on reload 0 of Aurelia 1. Every poll of that reload logged `{"button":true,"text":"Stop","fileOnly":false,"detection":"detected","status":"Recording… 0 s, 0 activities"}`, rising to "4 s, 1 activity" until the 5 s timeout.

Cause: none of H1-H3. The panel was recording when the step began, and the recording had started less than a second before. The measure's `toggle` clicked the record button and went on without waiting. While the page runs 500 clicks per `page.evaluate`, the panel's `startProfiling` eval waits behind them, so the "Profiler and track" stop click could land while `start()` was still waiting: the button still said Record, so that click started a second recording instead of stopping. It is a test cause. In the product a second click before the page answers restarts the recording, which the button text explains, so the product is unchanged and no delta spec is needed.

Fix (test): `toggle` reads `aria-pressed`, clicks, and polls until `aria-pressed` changes. The repeat mode stays, and a poll that does not see Record is now always logged. After the fix: `RELOAD_REPEAT=10` 10 of 10 (median 1041 ms), and the full measure 5 of 5 on both fixtures (Aurelia 1 medians 1028-1050 ms, Aurelia 2 1043-1055 ms).

**(c) Aurelia 1 Track updates.** A = `dist/` from `8c266079` (`git archive` into `C:/tmp/aurelia-ab`, `bun install --frozen-lockfile`, `bun run build`; hook.js 232,695 bytes), B = HEAD's `dist/` (235,759 bytes). `HOOK_MEASURE=1`, A, B, A, B, A, B back to back, 500 clicks, median of 7, ms:

| Pair | v1 idle A / B | v1 Track updates A / B | v2 idle A / B | v2 Track updates A / B |
|---|---|---|---|---|
| 1 | 2.9 / 3.1 | 2.9 / 2.7 | 4.9 / 5.1 | 5.2 / 5.0 |
| 2 | 3.0 / 3.0 | 3.0 / 3.0 | 4.7 / 5.5 | 4.9 / 4.7 |
| 3 | 3.1 / 2.9 | 3.3 / 2.9 | 4.6 / 4.7 | 4.9 / 4.8 |

Verdict: below the bar. B is never above A on Aurelia 1 Track updates (0 of 3 pairs over 15%). The watch is closed; the round 34 QA reading (3.3-3.6 against 2.9-3.3 ms) was noise.

**(d) Sources pane selection cost.** `SELECT_MEASURE=1` (`e2e/tests/select-cost-devtools.spec.ts`): a picker click on `last-item` of `?many=1000` to the frame after the panel inspector shows `last-item`, median of 7 after two warm-ups, three runs per fixture. A = `dist/` from `7d9d43a7`, B = HEAD's `dist/`, A, B pairs back to back in the same hour as (c). Run medians, ms:

| Pair | v2 A | v2 B | v1 A | v1 B |
|---|---|---|---|---|
| 1 | 143, 147, 142 | 146, 144, 137 | 147, 145, 141 | 154, 144, 152 |
| 2 | 146, 134, 151 | 142, 141, 138 | 149, 149, 139 | 139, 151, 141 |
| 3 | 139, 144, 140 | 144, 143, 144 | 139, 136, 141 | 141, 153, 146 |

Median of the run medians, A / B: v2 143 / 144, 146 / 141, 140 / 144; v1 145 / 152, 149 / 141, 139 / 146. The largest rise is 5% (v1, pairs 1 and 3), so no pair is over 15%. Verdict: below the bar, no fix. The picker round trip of about 140 ms is the same on both builds; the one window event per selection does not show.
