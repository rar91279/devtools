## Why

Two open rows from the fifth audit's "Left out" line, offered again in round 51; the Project Owner picks them because each is small, user-visible or memory-related, and has a known cause (roadmap "Next: round 51", order 6, after the user's items). The third row (pushed `NaN`/`Infinity` shown as `null`) stays in the backlog (reason in the backlog section).

- Router "was cancelled" without a router: `load()` returns `false` when no router is found (`src/hook/router.ts:415`), and the Router tab maps `false` to "Navigation to <path> was cancelled" (`src/panel/tabs/router-tab.ts:827`). On a page without a router the text is wrong; the Load field should not suggest a guard cancelled it.
- Settled requests without a Resource Timing entry stay in `pending` until recording stops (`src/hook/requests.ts:130-140`: `settle` removes an item only when its entry already arrived; `join` (`:111-119`) removes it only when an entry comes). A request whose entry never arrives (cross-origin without `Timing-Allow-Origin` still gets an entry, but a full Resource Timing buffer, `performance.clearResourceTimings()` by the app, or a service-worker answer give none) keeps its item and span info for the whole recording; a long recording on a polling app grows without bound and `join` scans a longer list per entry.

## What Changes

- `load()` answers `{ error: 'no-router' }` when the page has no router; the Router tab shows "This page has no router." (no "cancelled"), Aurelia 1 and 2.
- A settled request without an entry is dropped from `pending` after 5 s (`JOIN_WAIT_MS`), checked when the next request settles or an entry batch arrives (no timer); its span keeps the headers end it already has.

## Capabilities

### Modified Capabilities
- `panel-router-tab`: no-router load message.
- `profiler-recording`: pending requests are bounded.

## Impact

`src/hook/router.ts`, `src/panel/tabs/router-tab.ts`, `src/hook/requests.ts`. No `types.ts` change (the error string is a `HookCallError`). v1: same as v2. No new dependency, permission or pre-hook byte.
