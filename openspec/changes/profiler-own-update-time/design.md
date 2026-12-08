# Design

## Context

HEAD `6eca505` (names binding, lines not).

- `profiler.ts` `update(binding, start)` adds binding update time per binding to the open activity's `updates` map; `updateSpans` turns it into one `update` span per component at snapshot (resolving each binding's component once).
- `shared/profile.ts`: `workTime`, `ownTime` (activation minus child activations), `aureliaTime` (minus non-request children), `rank` adds `aureliaTime` of the activation and the update span's duration per component, so an update inside the component's own hook counts twice.
- Aurelia 1 records updates through `v1-bindings.ts` into the same `update` call.

## Decisions

**D1 Note the open span.** `update` reads the span on top of the profiler's stack (already kept for nesting) and accumulates time per `(spanId, binding)` in a `Map<spanId, Map<binding, number>>` on the activity, dropped with it. One array read and the existing map writes; no closure or object per update.

**D2 Snapshot.** For each activation-family span, `ownUpdates` = the sum of the times recorded under its id for bindings whose component is the span's component (the binding's component resolved once per binding, as `updateSpans` does). A child component's updates inside the parent's hook stay in the child's Updates and in the parent's time as a child row would (only the component's own bindings move).

**D3 Accounting.** `workTime` subtracts `span.ownUpdates ?? 0` for activation spans, so `ownTime`, `aureliaTime` and `rank` count those updates once, in Updates. `profile-compare.ts` uses the corrected own time. A missing field is 0, so profiles saved before this item rank as before.

**D4 File.** `profile-file.ts` `isSpan` accepts a numeric, finite, non-negative `ownUpdates` when present and rejects other values; no version change.

**D5 Detail and guide.** The span detail line adds "updates inside <ms> ms" when `ownUpdates > 0`. The guide drops the double-count limit and says profiles saved earlier keep their old own time.

**D6 Fixture.** A hook that sets a bound property in `binding` (v2) / `bind` (v1) behind a new `?profile` flag on both fixtures (check the name is free), with enough bindings that the update time is measurable.

## Measurement

Recording cost with the Profiler recording (500 counter clicks, median of 7, two runs) before and after, within run noise.

## Risks

- Numbers users compare across saved profiles change for components that update in their own hooks; the guide says so.

## Results

- **Where the time lands.** An update is noted on whichever span is on top of the owner stack, not only activations: inside an Aurelia 1 `bind` or an Aurelia 2 `attaching` the hook span holds it, and the snapshot gives `ownUpdates` to any span with a component id. `workTime` subtracts the span's own `ownUpdates` and those of the children it keeps (an activation keeps its hooks, compile and render in its own time), so own time and Aurelia time both count the time once.
- **Per update cost.** One `stack.length` read when no span is open; inside a span one `open.get` and one map write on the span. Bindings resolve to their component once per Stop through a cache that `updateSpans` shares.
- **Compare (D3).** `profile-compare.ts` is unchanged: it compares whole span durations per step, not own time, so there is no own time to correct, and subtracting `ownUpdates` there would show a false drop when an old profile is compared with a new one.
- **Aurelia 1 fixture.** Of `profile-card`'s about 1900 update calls, about 1000 run inside its activation; the rest run with no span on top (before `bind` or in the task queue after it), stay in Updates only and are not double counted. The e2e check is therefore "own time plus updates inside equals the activation plus its template rows before it, within 1 ms" instead of "own plus all Updates equals the span".
- **Measurement.** 500 recorded counter clicks, median of 7: before 3.6/3.4 ms (v2) and 2.8/2.7 ms (v1), after 3.7/3.4 ms and 3.1/3.0 ms; within run noise.
- **Screenshots.** No docs screenshot shows an activation with updates inside, so none was regenerated.
