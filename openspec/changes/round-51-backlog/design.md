## Context

Contracts: architecture section 4; `HookCallError` already carries the error text.

## Decisions

**D1 No router.** `load(null, path)` returns `{ error: 'no-router' }`; `routerLoad` passes it on. The Router tab maps `no-router` to "This page has no router." with kind `error`, before the generic "failed: <error>". `false` stays "was cancelled" for a router that refused.

**D2 Bounded pending.** Each settled item records `settledAt`. A `prune(now)` drops settled items without an entry older than `JOIN_WAIT_MS = 5000`; it runs at the start of `settle` and of `join`, so the list is pruned whenever requests happen, with no timer. Rejected: a timer (wakes an idle page); keeping a fixed count (a burst of fast requests would lose joins that are still coming).

## Risks

- A Resource Timing entry that arrives later than 5 s after settle is not joined; the span keeps `endsAt: 'headers'`, as for a request with no entry today.

## Results

(filled by the developer)
