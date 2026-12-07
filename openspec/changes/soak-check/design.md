# Design

## Context

Caps in the code (names binding, values as of 2026-12-07): Timeline buffer setting (`BUFFER_MAX` 5000 in `src/sidebar/preferences.ts`, hook `MAX_BUFFER` 5000 in `src/hook/timeline.ts`), Messaging log `MESSAGE_CAP` 500 (`src/panel/tabs/messaging-tab.ts`), profiler `MAX_ACTIVITIES` 500 and `MAX_SPANS` 20000 (`src/hook/profiler.ts`), `MAX_INTERACTIONS` 100 (`src/hook/interactions.ts`), Updates `RECENT_MAX` 20 per owner (`src/hook/updates.ts`). The Performance track clears its measures (spec performance-track "Measures are cleared at once"). The v2 fixture has `?stress` and `?many` but no ticker.

## Decisions

**D1 Fixture ticker.** With `?soak`, `main.ts` starts a `setInterval(…, 50)` that publishes `counter:changed` through the app's event aggregator, dispatches the Store's `increment`, and bumps a bound counter value. Nothing runs without `?soak`; the screenshots never use it.

**D2 Spec.** `test.skip(!process.env.SOAK)`. Opens the fixture with `?soak` in real DevTools (headless), opens the Aurelia panel, turns on Timeline recording, Profiler recording, Track updates and the Performance track (the Profiler records too, or its activity count would stay at 0), visits Messaging and Store once, then loops `SOAK_MINUTES` times (default 10), once per minute:
- the panel answers: Components Refresh renders the tree within 2 s;
- buffer sizes read through existing hook methods by `page.evaluate` on the inspected page (Timeline events against `configureTimeline().bufferSize`, profiler activities and spans from `getProfilingStatus`) and from the panel's view-model state (Timeline items against the panel buffer, Messaging log while the Messages sub-tab is shown, which is when it polls); interactions are read once from the profile after Stop at the end, the only place they exist, each at or under its cap;
- `performance.getEntriesByType('measure').length` on the page stays under 1000;
- `performance.memory.usedJSHeapSize` of the page and of the panel page stays within 2x of the first-minute reading (skipped where `performance.memory` is missing).
A failure names the buffer and its size (`expect(size, 'Messaging log').toBeLessThanOrEqual(500)`). Test timeout `SOAK_MINUTES * 60_000 + 120_000`.

**D3 Script.** `"e2e:soak": "SOAK=1 bun x playwright test --config=e2e/playwright.config.ts e2e/tests/soak.spec.ts"` (Bun Shell sets `SOAK` on Windows too; `bunx` is not found there, so `bun x`). No product code changes; if a buffer has no reader, the spec reads the rendered row count instead of adding a hook method.

## Copy

None.

## Risks

- Ten minutes of headless Chrome: opt-in only; QA runs it once per round.
- Heap readings vary; 2x is a coarse leak signal, not a budget.
- If a cap is breached, the fix is its own task in the round's leftovers slot, not in this item.
