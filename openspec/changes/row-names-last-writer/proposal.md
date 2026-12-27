## Why

Feature R99/23 (group 9, review point 11, M). Depends on R99/21 (same code) and R99/2 (line label).

A watched row says "logs changes" and stays silent when something changed. The line stands in another DevTools tab.

## What Changes

- After the first change the row says `set from voucher.ts:16` in the same place, as a link.
- Tooltip: `3 → 1, Basket.settle. Also in the Console.`
- If there is no room in the hook: only a tooltip on `logs changes`: `Changes are in the Console, with the line that made them.`

**Aurelia 1:** no line is known there, so "logs changes" stays.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `property-watch-and-break`: Watch state in words

## Impact

- `src/hook/property-watch.ts`, `watch.ts`, `property-list.ts|html`, `services-tab`
- Bytes: scratch build on HEAD: +77 in hook.js.
