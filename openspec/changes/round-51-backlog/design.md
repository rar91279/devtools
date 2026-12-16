## Context

Contracts: architecture section 4; `HookCallError` already carries the error text.

## Decisions

**D1 No router.** `load(null, path)` returns `{ error: 'no-router' }`; `routerLoad` passes it on. The Router tab maps `no-router` to "This page has no router." with kind `error`, before the generic "failed: <error>". `false` stays "was cancelled" for a router that refused.

**D2 Bounded pending.** Each settled item records `settledAt`. A `prune(now)` drops settled items without an entry older than `JOIN_WAIT_MS = 5000`; it runs at the start of `settle` and of `join`, so the list is pruned whenever requests happen, with no timer. Rejected: a timer (wakes an idle page); keeping a fixed count (a burst of fast requests would lose joins that are still coming).

## Risks

- A Resource Timing entry that arrives later than 5 s after settle is not joined; the span keeps `endsAt: 'headers'`, as for a request with no entry today.

## Results

- D1 built as planned: `load(null, path)` answers `{ error: 'no-router' }` (the path check still comes first); the only caller is `routerLoad` (install.ts), which passes it on. The Router tab shows "This page has no router." (kind `error`); `false` still maps to "was cancelled".
- The Navigate field only shows while a router is found, so the message is reached when the router goes away between the snapshot and Go (frame change, app torn down). 1.3 is therefore a hook-level e2e on the v2 fixture's `/?noRouter` page (`e2e/tests/router-hook.spec.ts`): `routerLoad` answers `{ error: 'no-router' }`. The v1 fixture has no router-less page; Aurelia 1 is covered by the unit test (`tests/hook-router.spec.ts`, a v1 record without a router).
- D2 built as planned: `settledAt` is set when a request settles without its entry; `prune()` runs at the start of `settle` and `join` and only allocates when something is due. Unit: 100 fetches without entries, 6 s, one more fetch, then the 100 entries arrive: none joins, all 101 spans keep `endsAt: 'headers'`; an entry 1 s after the response still joins (end = `responseEnd`).
- No e2e for D2: a missing entry needs a full Resource Timing buffer or a service-worker answer; the fake-clock unit tests cover it.
- Manual check (headless only otherwise): none needed beyond the Router tab's normal Go; the no-router text cannot be reached from the UI on a normal page.
