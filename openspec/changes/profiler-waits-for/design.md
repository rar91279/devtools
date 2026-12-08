# Design

## Context

HEAD `d4e7f20` (names binding, lines not). `RequestInfo.by { spanId, how: 'in' | 'probably' }`; `WaterfallSpan.waiting` is the tail `[end - waiting, end]`. `profiler-tab.ts` hook detail says "started n requests", the request detail "started in X" or "probably started by X". `src/shared/profile.ts` holds `rank` and the time helpers.

## Decisions

**D1 One pure function.** `waitedFor(span, spans): Array<{ request: WaterfallSpan; overlap: number }>` in `src/shared/profile.ts`: requests whose `request.by.spanId === span.id` and `how === 'in'`, whose interval overlaps `[span.end - span.waiting, span.end]`; `overlap` is the overlap in ms; sorted by overlap, longest first. Only spans with `waiting > 0`.

**D2 Text.** Hook detail: one extra line "waits for GET /users/1.json (1900 ms)" per request, up to three, then "and n more". The request label is the existing `span.label`. Activation detail of the same component: "loading() waits for GET /users/1.json" for the longest overlap among its own hooks. Ranked: the `aria-label` and the Ranked detail add "waits for n requests" (plural helper).

**D3 Child hooks.** A request started in a child component's hook counts for that child only: `by.spanId` already names the child's hook.

## Measurement

Not a recording path (panel text from the stored profile).

## Risks

- A request started in a hook that returned before the request ended but whose promise did not depend on it shows as "waits for": the overlap is what the data says; the guide says "was open while the hook waited".

## Build notes

- The overlap uses the panel's `ms` format ("1900 ms"), like every other time in the same detail; the plan's "1.9 s" would be the only seconds value there.
- Router hooks hang under the navigation span, not the activation, so the activation looks for its component's hooks by `componentId` across the activity, not among its children (found by the e2e).
- Ranked counts per component in the existing `rank` pass (`RankedComponent.waitsFor`), with the same overlap rule as `waitedFor`, so no extra walk over the spans.
