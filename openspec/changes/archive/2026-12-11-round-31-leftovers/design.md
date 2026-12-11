# Design

## Context

HEAD `d2340510` (names binding, lines not). Round 31 `timeline-duration-filter` added `row.duration` for handled DOM events and router navigations while the Timeline records: `timeline.ts` `eventWrapper` (:337-355) pushes the row before the handler and sets `row.duration = deps.now() - row.t` in `finally`; `spanNavigation` (:247-) returns a navigation's duration when the track or the Navigation layer records; `v1-timeline.ts` (:89) does the same for the Aurelia 1 router events. Its own A/B against `3a37b6ef` read within noise (v2 Timeline 18.4, 13.6 / 15.9, 16.0 ms; v1 15.8, 16.2 / 17.5, 15.4 ms). The round 31 QA, against round 30 numbers taken with an older build at another time, read Timeline recording 9.4-9.7 ms (v2) and 7.2-7.7 ms (v1), 10% and 10-18% above round 30.

## Decisions

**D1 A/B build without a worktree.** The `8cc1a3a6` hook is built from `git archive 8cc1a3a6` extracted to a folder outside the repository (never `git worktree`), with this checkout's `node_modules` linked in, by `vite build --mode hook`. The two `hook.js` files are swapped into `dist/build/hook.js` in turn, A (`8cc1a3a6`), B (round 32 start), A, B, in one hour; each run is `e2e/tests/hook-size.spec.ts` with `HOOK_MEASURE=1` (500 counter clicks, real DevTools with the panel open, median of 7), idle and Timeline recording (Events on), on both fixtures. `dist/` is rebuilt from the tree afterwards.

**D2 Bar.** A real rise is Timeline recording more than 15% slower in B than in A on a fixture and B slower in at least three of four pairs. Idle must stay within noise (it runs no timing code). Otherwise (a) closes with the numbers.

**D3 Only if the bar is crossed.** Make the timing cheaper without changing what the rows carry: read the clock once per handled event and share it between `row.duration` and the Performance track span (`track.now()` and `deps.now()` are both `performance.now` based), and do no `finally` work when no row was pushed and the track is off. Navigation timing keeps `navStarts` only while the Navigation layer or the track records. A unit test counts clock reads per handled event (failing first), then the A/B runs again.

**D4 Docs check.** For each round 31 feature (Timeline duration filter, Profiler bindings and tab dot, update outline and `sort:updates`, plugin section refresh, `/`, source-map coverage including the `af6f2d7d` HTML answer) compare the user guide section, the Antora page and the main spec; a wrong statement is fixed in the doc that is wrong, with the spec as the reference unless the spec contradicts the code.

## Risks / Trade-offs

- [The A/B is noisy] Two pairs on each fixture and the three-of-four rule; a borderline result is recorded as such and measured again in the round 32 QA.
- [The `8cc1a3a6` export needs a different `node_modules`] `package.json` and the lockfile did not change between `8cc1a3a6` and HEAD (round 31 QA), so linking this checkout's `node_modules` is enough.

## Results

**Builds.** A is `8cc1a3a6` built from a `git archive` export in `%TEMP%\ab-8cc1a3a6` with this checkout's `node_modules` joined in: `hook.js` 245,425 bytes (it still has esbuild `keepNames`, dropped in `bf964f69`). B is the round 32 start `9c36bca7`: `hook.js` 228,081 bytes. Pre-hook 3.75 kB, unchanged.

**A/B (2026-12-11, 16:17-16:19, one run each, A, B, A, B).** `HOOK_MEASURE=1`, 500 counter clicks, real DevTools with the panel open, median of 7, in ms.

| Fixture | Run | Idle | Timeline | Profiler |
| --- | --- | --- | --- | --- |
| Aurelia 2 | A1 | 6.0 | 9.4 | 5.8 |
| Aurelia 2 | B1 | 5.2 | 7.6 | 4.8 |
| Aurelia 2 | A2 | 5.4 | 9.8 | 5.3 |
| Aurelia 2 | B2 | 4.8 | 8.9 | 4.8 |
| Aurelia 1 | A1 | 3.0 | 6.4 | 4.1 |
| Aurelia 1 | B1 | 2.9 | 8.1 | 3.4 |
| Aurelia 1 | A2 | 3.1 | 6.5 | 3.5 |
| Aurelia 1 | B2 | 3.2 | 6.2 | 3.2 |

Reload and profile to first activity stayed at 1032-1043 ms in every run.

**Decision (D2): bar not crossed, group 2 not needed.** Over the four pairs (two per fixture), B's Timeline recording is slower in one pair only (Aurelia 1, first pair: 8.1 against 6.4 ms, +27%). The second Aurelia 1 pair has B 5% faster (6.2 against 6.5). On Aurelia 2, B is faster in both pairs (7.6 against 9.4, 8.9 against 9.8). The round 31 QA rise was a comparison with round 30 numbers from another session. Idle is within noise (2.9-3.2 and 4.8-6.0 ms). If the round 32 QA sees Aurelia 1 Timeline recording above 8 ms, it measures again.

**Docs check (D4).** The user guide, the Antora pages (`timeline.adoc`, `profiler.adoc`, `components.adoc`, `settings.adoc`, `plugins.adoc`, `shortcuts.adoc`) and the main specs agree on all six features: the Timeline duration filter (forms `>20`, `>20ms`, `> 20`, `>=20`, rows without a duration hidden, `>x` as text, `12.4 ms`), the Profiler bindings (`value → text · 1× · 0.1 ms`, at most ten, "and N more", old profiles show the summary) and the tab dot ("Profiler is recording"), the update outline strengths (3 and 10, matching `HOT`/`HOTTER` in `src/hook/updates.ts`) and `sort:updates`, the plugin section refresh, `/` with Ctrl/Cmd+F ("Ctrl+F / Cmd+F or /" in `src/shared/shortcuts.ts`), and source-map coverage (header, index maps, inline scripts). No contradiction found, so nothing is changed. The `af6f2d7d` behaviour (a `text/html` answer to a script request counts as not fetched) is in no doc, and no doc says anything that contradicts it. It is covered by `tests/editor-link.spec.ts`.
