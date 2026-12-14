## Context

Audit file `audit-round-39.md`, change `audit2-hook-values`; HEAD `f2d320f2`. `sanitize.ts`: `sanitizeForTransport` 4-88 (`MAX_DEPTH` 5, `MAX_KEYS` 30, `MAX_ARRAY` 50, markers `[Max Depth]`, `[Circular]`, `[...n more]`), `serializePropertyValue` 90-97. `stream.ts`: `flush` near 43-50. `store.ts`: `copy` near 129-137, `attach` near 209-222. `plugins.ts` near 256. `expression.ts`: `isBindingLike` near 85-99. `template-snapshot.ts`: `getControllerBindings` near 205-213. Re-grep before editing.

## Goals / Non-Goals

**Goals:**
- A payload copy costs at most a fixed number of object visits, whatever the graph's shape.
- Every copy can be posted and stringified.
- No app object is mistaken for a binding.

**Non-Goals:**
- Sharing copies between consumers (a publish still copies once per consumer; the budget bounds each).
- Changing the depth, key or item caps.

## Decisions

D1 (audit 2). The budget is 2000 object and array visits per top-level `sanitizeForTransport` call, counted in a shared counter passed down the recursion (primitives and markers are free). When the counter is spent, each further object, array, Map or Set becomes the string `[Too large]`; primitives still copy. 2000 keeps today's largest real payloads whole (the fixtures' store states and event payloads stay far below it) and bounds a worst case at about 2000 × 30 keys of work. `seen` keeps its ancestor meaning (`[Circular]` only for real cycles); the budget alone bounds shared graphs. The marker is plain words, like `[Max Depth]` and `[Circular]`.

D2 (audit 3). In `sanitizeForTransport`: a symbol becomes `String(value)` (`Symbol(id)`), a BigInt `` `${value}n` ``. A Map becomes an object of its entries keyed by `String(key)` and a Set an array of its values, as `toJson` already does, capped by `MAX_KEYS` / `MAX_ARRAY` with the usual "more" note, each counted in the budget. `serializePropertyValue` copies a symbol and a BigInt the same way and keeps their `type` (`symbol`, `bigint`).

D3 (audit 3). `flush` posts inside `try`/`finally`: on a throw the batch's length is added to `dropped` (so the next batch reports it), and the `finally` reschedules while the queue holds events. With D2 a throw should not happen; this guards whatever D2 misses.

D4 (audit 3). `attach` builds its first records before it marks the store attached; if anything throws, the store is not in `attached` or `entries`, so the next `discover` retries it. `store.copy` and `plugins.ts` already fall back to `deps.sanitize`; with D2 that fallback can always stringify.

D5 (audit 8). `isBindingLike`: the instruction shape needs `from`, `to`, `mode` and a string `type` (Aurelia 2 binding instructions); the class-name match counts only together with an AST (`ast`, `sourceExpression`) or a bind method (`updateTarget`, `updateSource`, `callSource`). The AST-plus-target rule stays.

D6 (audit 15). `getControllerBindings` returns `controller.bindings` first when `controller.definition` is set (Aurelia 2), else `controller.view?.bindings` (Aurelia 1), else `controller.viewCache?.peek?.()?.bindings`. The `viewModel.view` and `viewModel.$view` lookups go.

## Risks / Trade-offs

- D1: a payload above 2000 objects is cut; before, it was copied whole (or hung the page). The Timeline payload shows `[Too large]` where it was cut.
- D1 cost: one counter increment per object; QA measures recording cost A/B against `f2d320f2`.
- D5: an app object built like an Aurelia 2 instruction (`from`, `to`, `mode`, string `type`) still counts; acceptable.

## Results

Built on 32d5db02.
- D1/D2 (c5954a90): `sanitizeForTransport` copies through an internal `copy(value, state, depth)` with an ancestor set and a visit counter (2000). The shared depth-5 graph that took about 57 s before copies in a few ms. A Set is read only up to its first 50 values. Errors, Dates and other built-ins are returned before the budget, so they cost no visit.
- D3/D4 (fdf0fa03): `flush` posts in try/catch/finally. `attach` marks the store attached and stores its entry only after the first records are pushed; a failed attach can call `connectDevTools` again on the retry (shim only), which is harmless because the newest own connection is taken. `plugins.ts` needed no change: its rows already go through `deps.sanitize`.
- D5 (992d228f): as designed.
- D6 (b7f9a6ad): a shared `viewOf` (controller.view, else viewCache.peek) also replaces the view-model lookup in `getControllerInstructions`.
- Docs (53ccdef8): user guide and Antora Timeline and Messaging pages note the 2000-object copy and `[Too large]`; delta specs synced into the main specs. No screenshot shows the changed text, so none was regenerated.
- Tests: hook-*.spec.ts and inspector*.spec.ts 1426/1426; e2e Aurelia 1 (aurelia1-devtools, aurelia1-hook, v1-row-flake) 53 passed, 4 skipped; Aurelia 2 (timeline, timeline-burst, messaging x3, store x2, property-watch x2, inspector-devtools, open-template) 140 passed. `bun run lint` clean.
- Size: hook.js 235,912 bytes (round 38: 234,536; after audit2-hook-inspect 235,427). Pre-hook unchanged at 3753 bytes.
- Review: Senior Engineer pass was the developer's own read of the diff; no should-fix findings.
