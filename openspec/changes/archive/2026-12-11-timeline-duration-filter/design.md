# Design

## Context

HEAD `8cc1a3a6` (names binding, lines not). `types.ts:664` `TimelineRow.duration?: number` is unused. `timeline.ts`: `recordEvent` (:207) pushes the row; `eventWrapper` (:336-349) pushes it before the handler (:340) and reads `track.now()` only while the Performance track is on (:341-342), for `spanEvent` (:230); `spanNavigation` (:248-269) keeps `navStarts` only while the track is on; navigation rows are pushed at :283. `v1-timeline.ts` pushes v1 history rows (:170) and v1 router rows. Panel: `timeline-tab.ts` `toItem` (:127-149) builds `search`; `matcher` (:260); `visibleItems` (:269-272); incremental counts and windows at :688-689 and :719-723 also call `matcher.test(item.search)`.

## Decisions

**D1 Event duration.** In `eventWrapper`, when `row` exists take `start = deps.now()` (the Timeline clock, `performance.now` based) before calling the handler and set `row.duration = deps.now() - start` in `finally`, before any rethrow. The Performance track keeps its own `track.now()`. First task: check that the stream copies the row after the handler returns (rows go out in the next stream batch, not synchronously). If the copy is synchronous, the end sends a `timeline-patch` of `{ id, duration }` instead and the panel applies it by id; record which in Findings.

**D2 Navigation duration.** `navStarts` records the start whenever the navigation layer records (not only while the track is on); the navigation end row (`navigation-end`, `-error`, `-cancel`) carries `duration = end - start`. Aurelia 1: the router's `router:navigation:processing` to `router:navigation:complete` pair in `v1-timeline.ts` gives the same. Starts are dropped at the existing cap.

**D3 Filter token.** A pure `parseDurationFilter(text): { min: number | null; rest: string }` (in `src/sidebar/text-match.ts` next to `textMatcher`) finds one token `>N`, `>=N`, `> N` with an optional `ms`, case-insensitive, N a non-negative decimal; anything else stays in `rest`. `>` and `>=` behave the same (durations are fractional). With the regex toggle on, the token is still read first.

**D4 One predicate.** `TimelineTab.shows(item)` = layer on, `matcher(rest).test(item.search)`, and `min === null || (item.row.duration ?? -1) >= min`; `visibleItems` and the two incremental paths call it. The parsed filter is cached per `filter` change, not per row.

**D5 Row text.** `toItem` sets `durationText` (`formatDuration`, the Profiler's existing formatter if one exists in `src/sidebar/format.ts`, else one decimal and "ms"); `timeline-tab.html` renders it in a muted span after the title; the row's `label` (aria) gains ", 12.4 ms".

ASK USER defaults: durations only for event handlers and router navigations, only while the Timeline records; token `>N`, `>Nms`, `>=N`; rows without a duration hide while a threshold is set.

## Measurement

Recording cost by the RC1 method: real DevTools with the panel open, Timeline recording the Events layer, 500 counter clicks, page `performance.now` around the clicks, median of 7, two runs, both fixtures, against `round-30-leftovers`' last commit the same hour; idle too. Done when the Timeline mode is within run noise (target: below 5%).

## Results

Recording cost, 500 counter clicks, headless, real DevTools with the panel open, median of 7, two interleaved runs each the same hour, base = a build of `3a37b6ef` (round-30-leftovers' last commit) / after = this change. v2 idle 10.4, 6.8 / 11.2, 6.2 ms; Timeline recording 18.4, 13.6 / 15.9, 16.0 ms. v1 idle 6.6, 4.8 / 5.3, 4.5 ms; Timeline recording 15.8, 16.2 / 17.5, 15.4 ms. The ranges overlap on both fixtures: within run noise, as expected for one clock read per handled event. `hook.js` 227 025 to 227 242 bytes; `prehook.js` byte-identical.

## Findings

- D1 holds: `push` hands the row object to `stream.emit`, which queues it and posts the batch from a timer (`stream.ts` `flush`, 0 or 100 ms), so `row.duration` set in the wrapper's `finally` goes out with the row; no `timeline-patch` message is needed. The event duration reuses the row's own `t` as its start, so recording adds one `deps.now()` per handled event. A handler that throws still gets its duration. An async handler's duration is its synchronous part only.
- D2: `spanNavigation` now runs while the track or the Navigation layer records, returns the duration at the end and draws the track span only while the track is on. Aurelia 1 goes through the same function from `v1-timeline.ts` (`processing` to `success`/`canceled`/`error`).
- Fixtures: the v2 fixture's **Slow click** (300 ms busy loop) already existed; the v1 fixture gained the same button (`.slow-click-btn`, `slowClick()`).
- D3: the token must start the text or follow a space, so `a>5` stays text. With the token removed, the rest has its spaces collapsed.
- D5: `src/sidebar/format.ts` has no millisecond formatter; `toItem` formats with one decimal inline. The filter field's title (when the pattern is valid) now says "Filter by text; >20 keeps events that took 20 ms or more", so the token can be discovered.
- Event row labels end with the duration, so the end-anchored labels in `e2e/tests/timeline.spec.ts` and `profiler.spec.ts` now match it.
