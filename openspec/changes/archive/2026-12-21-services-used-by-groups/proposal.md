## Why

Finding 3.16 of `docs/team/tab-review-2026-12-21.md` (round 84, Services small findings): for a widely injected service such as `IEventAggregator`, "Used by" lists every component instance on its own row, so twelve `counter` instances are twelve identical rows. The rest of the Services findings are already built (3.17, 3.18 and 2.8 in round 81).

## What Changes

- Used by groups the consumers by component name and how they inject it: one row per group, the name as the link (it selects the first instance), then "field ea" or "in inject", then "12 instances" when there is more than one.
- At most 200 groups are listed, then "and N more", as Resources Used in does.
- The section count stays the number of consumers (instances), so the rows add up to it.

## Capabilities

### Modified Capabilities
- `services-tab`: Used by rows grouped by name and how, capped at 200.

## Impact

`src/panel/tabs/services-tab.ts|html`, unit specs, the Services e2e. 0 hook bytes (the hook already answers one entry per consumer). Aurelia 1 and 2.
