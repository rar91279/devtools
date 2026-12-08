# Design

## Context

HEAD `d4e7f20` (names binding, lines not). Round 27 status line in `docs/team/roadmap.md`. `profiler.ts` `update` (:502-516) fills `span.updated` while a span is open, `ownUpdates` (:446-453) walks it at snapshot (round 27 item 7); `finish` (:165-182) checks `deps.track?.on` per closed span (item 8). `sidebar-app.ts` `openPanel` (:34-39) asks the devtools page through `sidebar-debug-host.ts` `openPanel` (:430-432) and shows "Switch to the Aurelia tab" when it answers `shown: false`. `.computed-row.setter .disclosure-spacer { display: none }` (`inspector-internals.css`, `13be435`).

## Decisions

**D1 Paired measurement (a).** The RC1 method (`qa-rc1.md` "D2 measurements") on the v1 fixture with the Profiler recording and the Performance track on: builds of HEAD and `6eca505` side by side, each built outside the repo's working tree (`git archive` of the commit into the scratchpad, then `bun install` and `bun run build` there; never a git worktree), alternated A-B-A-B, six runs each, the same hour. Verdict rule: real when the HEAD median of run medians is more than 15% above the base and HEAD is higher in at least five of six pairs. One set of pairs on v2 as a control.

**D2 If real.** The same paired run on `5846e4e^`, `133f213` and `abbe597` names the round 27 item; a CPU profile of 500 clicks taken by the test through a page CDP session (`context.newCDPSession(page)`, test code only) names the function. Fix with a failing unit test first; the fix keeps the round 27 behaviour (updates inside counted once, hook spans mirrored). Default if not real: the numbers go into this file and `tasks.md`, the watch closes, no code change (ASK USER default, roadmap).

**D3 Aurelia 1 with (b).** `<div with.bind="users[0]" class="first-user">${name}</div>` in the v1 `app.html` beside the repeat, with a hint sentence. The e2e selects `div.first-user` in the Elements panel; the pane's item section shows `name` and Scope chain's first frame reads `with.bind="users[0]"`. A defect found is fixed here with a failing unit test first.

**D4 Open in Aurelia panel (c).** Real DevTools, both fixtures: `inspectInElements` on the second `user-card`, click the pane's link, then the panel target shows `user-card` in the inspector header. If the devtools page answers `shown: false` in headless Chrome, the test asserts "Switch to the Aurelia tab" and that the panel, once shown through `showPanel`, has that `user-card` selected; this file records which path ran. Ran: Chrome for Testing headless answers `shown: true` and ignores `show()`, so the test shows the panel itself and checks the selection (see `tasks.md` 3.1).

**D5 Object-valued setter (d).** `get contact()` returns a cached `{ email, role }` object (the same object each read, so the row does not churn), `set contact(value)` assigns `email` and `role` from it. Geometry e2e: the expanded row's first child name box starts 12 px (±1) right of the setter row's name box. If not, the fix is in `inspector-internals.css` only.

**D6 Docs (e).** One sentence in the Memory chapter's Check for leaks part.

## Measurement

(a) is the measurement. Measured 2026-12-08, the same hour, HEAD (`54ae87c`, product code as `d4e7f20`) against `6eca505`, both built outside the working tree, alternated A-B per pair, each run a fresh headless Chrome with real DevTools and the panel open, Profiler recording from the panel, Performance track on (asserted on before every batch), 500 counter clicks, median of 14 batches per run (HEAD / base, ms):

- v1: 10.1/10.3, 10.5/10.4, 11.4/10.2, 10.1/9.8, 10.1/11.0, 10.0/10.9. Median of run medians 10.1 against 10.4 (ratio 0.97), HEAD higher in 3 of 6 pairs: not real.
- v2 control: 12.7/11.4, 11.6/11.0, 11.3/11.0, 11.4/10.9, 11.9/11.1, 11.4/11.5. Median 11.6 against 11.1 (ratio 1.05), HEAD higher in 5 of 6: under the 15% bar, not real.

A first set without the track asserted was bimodal (about 4.5 or 10 ms per run on both builds): the panel's stored track setting raced the test's own switch. That set is discarded; the numbers above are from the corrected run. Verdict: noise, watch closed, no code change.

(b)-(e) are not recording paths.

## Risks

- (a) The machine drifts between hours; pairs are interleaved for that reason.
- (d) Docs screenshots that show `user-card` Computed change; re-take only those.
