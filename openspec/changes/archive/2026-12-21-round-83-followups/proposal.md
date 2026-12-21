## Why

Round 84 carry-over (round 83 QA in `docs/team/roadmap.md`, passed, no open defect): the ponytail review's should-fix 1. On a page that is not cross-origin isolated Chrome rounds `performance.now()` to 100 µs, so a 30 µs hook measures exactly 0 and reads "0 ms" (profiler.png: "user-detail canLoad() 0 ms"). Finding 2.11 ("a tiny time must not read as took nothing") is not solved on normal dev servers.

## What Changes

- A measured duration of 0 reads "<0.1 ms", like any duration under 0.05 ms. Only the Waterfall ruler's first tick keeps "0 ms" (it is a position, not a duration).
- Review nice-to-have 2 (an app-wide `transitionPlan` shows on every route's Config) is not built: it needs hook bytes to send only the route's own value, and the round 83 ASK USER (2) default is "show it, it is the plan that runs".

## Capabilities

### Modified Capabilities
- `profiler-tab-ui`: an exact 0 duration reads "<0.1 ms"; the ruler start stays "0 ms".

## Impact

`src/shared/profile.ts`, `src/panel/tabs/profiler-waterfall.ts`, unit specs; e2e or docs text that expects "0 ms" on a row. 0 hook bytes. Aurelia 1 and 2.
