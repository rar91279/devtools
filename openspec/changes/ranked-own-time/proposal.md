## Why

Feature R99/1 (group 1, review point 1, S). Depends on no other change of this round.

Ranked puts the parent first. On a run where `price-tag` took 149 of 157 ms, `app` stands on top and `price-tag` gets 48 %. An update row holds the time of the child components that ran inside it, and `rankComponents` adds the whole duration.

## What Changes

- The time of component rows that ran inside an update no longer counts for the component of that update.
- Order, bar, Total and share follow.
- Tooltip on Total when several updates were joined: `Approximate: several updates were joined.`
- No share where waiting is longer than working.

**Aurelia 1:** same rows, same rule.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `profiler-tab-ui`: Ranked counts each component once; Key numbers of a ranked component

## Impact

- `src/shared/profile.ts` (`rankComponents`), `src/panel/tabs/profiler-tab.ts` (`keyNumbers`)
- Agents: `src/hook-agents/profile.ts` calls the same function and gets the same order
- Bytes: 0 in hook.js. hook-agents.js bundles `rankComponents` and has 59 bytes left: measure.
