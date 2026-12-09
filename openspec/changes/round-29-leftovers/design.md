# Design

## Context

HEAD `23dcbff1` (round 29 archived; names binding, lines not). Round 29 QA report and status line in `docs/team/roadmap.md`. The Timeline's reload path: `timeline-tab.ts` `reloadAndRecord` (:599) calls `debugHost.reloadAndRecord` (`sidebar-debug-host.ts` :418, injects pre-hook and hook through `inspectedWindow.reload({ injectedScript })`), then the tab hears `onPageNavigated` (:511) and reads the buffer in `catchUp` (:526). The failing e2e is `reload-and-record-devtools.spec.ts` "Aurelia 1: records the initial route without pressing Record" (:154). When it fails, the page's hook holds the `page load /` row with recording on, the Components tab announces "Selected app again after the page reloaded." and the Timeline list is empty. The round 28 QA build is in the session scratchpad `r28base` (its `node_modules` is a junction to the repo's).

## Decisions

**D1 Find the cause first (a).** Loop the e2e 25 times on HEAD and 25 times against the `r28base` build (same hour) and write both counts into `tasks.md`; then add a log of the order of `onPageNavigated`, the `catchUp` read and its result while looping, and name the losing order in this file. Expected shape (not verified): `catchUp` reads before the new page's hook has installed or before the v1 router's first navigation is in its buffer, gets an empty or "no hook" answer, and nothing reads again. When done, remove only the `r28base` `node_modules` junction with `rmdir` (never its contents), then the folder.

**D2 Fix rule (a).** After a reload the Timeline reads again when its first read came back empty or without a hook, until the hook answers or the existing navigation retry gives up (reuse `navigation-retry.ts`, as the Components tab does since round 27); a row the page recorded is never dropped by the panel. No new timer beyond the shared retry; no change to the hook's buffer unless D1 shows the row is not in the buffer at read time (then the recording cost with the Timeline on is measured on both fixtures). Unit test first: a fake host that answers the first `catchUp` empty and the second with the row; the list shows the row.

**D3 Cached switch and promise branches (b).** First task: on the v2 fixture (`app.html` has `switch.bind` and `promise.bind`), with "Show hidden (cached) components" on, flip the switch case and let the promise settle, and check whether rc.2 keeps the inactive views (the round 29 unit rule says they read as cached). If it does: an e2e finds the inactive branch's component as a muted `cached` row. If it does not: write the finding here and in the guide's cached-components note, and keep the unit rule.

**D4 Elements pane hooks and template (c).** One e2e in the Elements pane on `user-detail` (v2): the Lifecycle hooks section reads "also runs AuditHooks.loading()" with the class's Open in Sources at the right end (`open-actions`), and More actions lists Open template in Sources and in editor.

**D5 Classified, not built.** The Aurelia 2 dev-server template name (`user-card.html`): the e2e fixtures serve built bundles, the rule is unit-covered, on the user's manual checklist: backlog notes row. Dark-theme look of cached rows and pinned pills: tokens defined for `:root.dark`, on the user's manual checklist: backlog notes row. Soak panel heap 16.0-17.8 MB (rounds 26-28: 15.5-18.5 MB): within range, the watch stays in the round 30 QA. `broken-widget` and the Aurelia 1 missing-row watches: did not show; they stay in the round 30 full suite.

No `types.ts` change expected; architecture §4 contracts unchanged (pull through `inspectedWindow.eval`).

## Findings

**D1 result.** Before the fix: HEAD failed 3 of 110 runs (1/25, 0/25 and 2/60 in three loops), the round 28 build 0 of 25 in the same hour, so round 28 likely had the race too at a lower rate (the loops cannot tell). Every passing run took the same order: `onPageNavigated`, the first `configureTimeline` fails with "has no execution context", the retry 500 ms later succeeds and its read holds the `page load /` row. The losing order: `onPageNavigated`, the first `configureTimeline` already succeeds on the new document (about 25 ms later), its read comes back from the new document with recording on and no rows because the v1 router has not navigated yet, and the row it records next never arrives as a push (no run, passing or failing, got a pushed row after the reload), so nothing reads again. The row is in the hook's buffer, so the hook is unchanged.

**D2 as built.** `readAfterReload` in `timeline-tab.ts`: after the reload's `configureTimeline` succeeds, the tab reads; while it has no row and is still recording it reads again every `NAVIGATION_RETRY_MS`, at most the retries left from `NAVIGATION_RETRIES`, on the same `resumeTimer` the navigation retry uses. A normal open (`syncAndCatchUp`) is unchanged and reads once; a reload whose first read has rows reads once; a push that lands between reads ends the loop after at most one more read. After the fix: 25 of 25 twice on Aurelia 1, and the whole `reload-and-record-devtools.spec.ts` (Aurelia 1 and 2) three times.

**D3 result.** rc.2 keeps the views: `Case.deactivate` and the `pending`/`then`/`catch` controllers deactivate their `view` and keep it until `dispose`, so no limit is recorded and the guide's cached-components note already names `switch` cases and `promise` branches. The fixture's `promise.bind` only holds spans, so the v2 fixture got a `?branches` section (a `switch` and a `promise` with a `role-chip` in each case and branch, Next case and Resolve branch buttons). The e2e in `inactive-components-devtools.spec.ts` finds the `role-chip` under `case` as a cached row after Next case, and the one under `pending` after Resolve branch.

**D4 result.** The e2e is in `inspector-devtools.spec.ts`. The pane's More actions menu was empty in 1 of 12 runs after one click (the menu closed again right after the selection settled); the test opens it again until the entries are there. Whether the menu closing on a fresh read of the same component bothers a user is a backlog notes row, not built here.

## Risks

(a) is a race: the fix must not delay the first read on a normal open nor read twice when the first read had rows. Loops of 25 before and after are the check.
