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

## Findings
