## Why

Round 12 gave Aurelia 2 navigation rows readable words ("Navigating to /users/1", "Navigated to /users/1" with the routed component). Aurelia 1 still records `pushState`, `replaceState` and `popstate` rows with the full URL, and its router's `router:navigation:*` publishes never become Navigation rows, so the same click reads differently on the two versions and an Aurelia 1 row cannot select the routed page (backlog round-13 item 7). Round 13 item 4 also builds the Aurelia 1 Profiler's navigation spans on these events.

Roadmap feature id: `aurelia1-navigation-rows` (roadmap "Next: round 13", item 3; architecture §19 R13-3).
Dependencies: none (round 12 `page-changes-and-navigation-rows` shipped the words).

## What Changes

- Aurelia 1 Navigation rows come from the v1 router's `router:navigation:processing|success|canceled|error|complete` through the existing `router-v1.ts` tap, with the Aurelia 2 words.
- The "Navigated to" row names the routed view model in the Component column.
- History rows that a router navigation caused are no longer recorded; history changes without a router navigation stay.

Aurelia 2: unchanged.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `timeline-recording`: MODIFIED "Navigation rows name the target", "Navigation layer rows"; ADDED "Aurelia 1 history rows only without a router navigation".
- `timeline-tab-ui`: ADDED "Aurelia 1 navigation rows read like Aurelia 2".

## Impact

`src/hook/timeline.ts`, `src/hook/router-v1.ts`; v1 fixture unchanged; `e2e/tests/aurelia1-devtools.spec.ts` (Timeline option regex); specs, user guide "Timeline tab" and "Aurelia 1 limitations", Antora `timeline.adoc`, `aurelia-1.adoc`.
