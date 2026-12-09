# Design

## Context

HEAD `8cc1a3a6` (names binding, lines not). `profiler.ts`: `OpenActivity.updates: Map<binding, { count, time, start }>` (:51), filled by `update` (:508-519); `componentOf` (:444) caches the owner per binding; `updateSpans` (:469-486) folds bindings into one `WaterfallSpan` per component at snapshot. `types.ts:863` `WaterfallSpan`. `updates.ts` takes an `unparse` dep and caps expressions at `EXPRESSION_MAX` 120. Panel: `profiler-tab.ts` detail `case 'update'` (:769-770); `recording` (:123), set at :410, :419, :440. `panel-app.ts` `setTimelineRecording` (:398-401) sets `TabSpec.recording`; `tab-bar.html:13` and :33 render the dot with the fixed title "Timeline is recording".

## Decisions

**D1 Stats at Stop.** `updateSpans` also groups each component's bindings, sorts them by `time` and keeps the top 10 as `bindings: { expression: string; target?: string; count: number; time: number }[]` plus `moreBindings: number` when cut. Expression: the profiler deps gain the same `unparse` the update highlighter has (one function passed in `install.ts`), read only here; v1: `binding.sourceExpression` through the helper in `v1-bindings.ts` (first task checks every v1 binding kind of the fixture gives text). Target: `binding.targetProperty` when it is a string. Text capped at 120 characters.

**D2 Contract.** `WaterfallSpan` gains `bindings?` and `moreBindings?`; old saved profiles have neither and render as today. `profile.ts` keeps them on save and import.

**D3 Detail lines.** `case 'update'` returns the existing line plus one line per binding: "`user.name` → textContent · 120× · 4.2 ms", and "and 2 more" last. Plain text lines, as the other detail lines.

**D4 Dot per tab.** `setTimelineRecording(on)` becomes `setRecording(tabId, on)`; `TabSpec` gains `recordingTitle` ("Timeline is recording", "Profiler is recording"); `tab-bar.html` reads `tab.recordingTitle`. `profiler-tab.ts` calls `setRecording('profiler', …)` where it sets `recording`.

ASK USER defaults: at most 10 bindings per component; the Profiler tab gets the dot.

## Measurement

Recording cost with the Profiler recording (RC1 method, both fixtures, against `timeline-duration-filter`'s last commit the same hour): unchanged within noise (no recording code changes). Stop time for an activity of 500 counter clicks (panel `performance.now` from Stop to the rendered list), median of 7, before and after.

## Results

Hook-side, headless, 500 counter clicks while the Profiler records, median of 7, two runs each, the same hour; base = `724fc22c` (timeline-duration-filter's last commit), after = this change. The `MEASURE=1` case in `e2e/tests/profiler-own-update-time.spec.ts` now also times `stopProfiling` in the page.

| | Base | After |
| --- | --- | --- |
| v2 500 recorded clicks | 3.3, 3.3 ms | 3.3, 3.3 ms |
| v1 500 recorded clicks | 2.8, 2.7 ms | 2.8, 2.7 ms |
| v2 stop | 0.1, 0.0 ms | 0.1, 0.1 ms |
| v1 stop | 0.2, 0.2 ms | 0.3, 0.3 ms |

Recording cost is unchanged, as expected with no recording code changed. Stop grows by about 0.1 ms on v1 (describing the bindings). `hook.js` 227 242 to 227 780 bytes; `prehook.js` unchanged (3.75 kB).

## Findings

- D1 deviation: instead of a new `unparse` dep and a separate v1 path, the profiler gets one dep, `describeBinding`, which is the update highlighter's existing `describeTarget`/`describeExpression` (`updates.ts`). That already handles Aurelia 2 (`unparse` of `binding.ast`) and Aurelia 1 (`sourceExpression.toString()`, the aurelia-binding Unparser), caps text at 120 characters, and names the target as the Components tab's recent updates do (`text`, `span.title`, `counter-badge.count`) rather than the bare `targetProperty`. A target it cannot name (`?`) is left out; a failing read never breaks Stop.
- 1.2: on the v1 fixture one counter click gives `value → text`, `value → counter-badge.count` and `Doubled: ${doubled} → span.title` (an interpolation with text parts unparses to its template text). v1 `ChildInterpolationBinding` and `Binding` both carry `sourceExpression`; listeners and `ref` never call `updateTarget`.
- Import validation (`profile-file.ts`) checks the shape of `bindings` and `moreBindings` when present; files without them load as before.
- D4: `setTimelineRecording` became `setRecording(tabId, on)`; `PANEL_TABS` holds each tab's `recordingTitle`. The dot and a shown profile never appear together (Record clears the shown profile), so the docs screenshot `profiler-bindings.png` shows the binding lines only.
- Stop time is measured in the hook, not in the panel: the panel only formats the lines when an update row is selected.
