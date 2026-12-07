## Why

Every buffer cap (Timeline buffer, Messaging log, profiler activities, interactions, Performance track measures) is unit-tested alone, but nothing checks that the panel stays usable and the buffers stay at their caps over a long session on a busy app (critique P10, complaint 1; Ember inspector issue #2532). The check was deferred until round 20 moved the hook code, so it tests the final shape.

Roadmap feature id: `soak-check` (roadmap "Next: round 21", item 5; backlog round-21 candidate 1, round-18 candidate 4; architecture R21-5).

## What Changes

- v2 fixture `?soak`: a ticker (every 50 ms: `counter:changed` publish, Store `increment` dispatch, a bound value change). No visible change without `?soak`.
- New Playwright spec `e2e/tests/soak.spec.ts`, skipped unless `SOAK=1`; `SOAK_MINUTES` (default 10). Package script `e2e:soak`.
- Not in the default suite; run once at each round's QA.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `devtools-panel`: ADDED "Long sessions stay within the caps".

## Impact

v2 fixture (`app.ts` or a small `soak.ts` imported by `main.ts`), new `e2e/tests/soak.spec.ts`, `package.json` (one script), `docs/team/backlog.md` (candidate moved). No product code, no permission, no dependency, no pre-hook bytes.
