## Why

Feature R99/21 (group 8, decision of 2026-12-27, M). Depends on R99/20.

The two entries are missing on exactly the rows that raise the question: a field that only code uses has no observer. The user decided that the click may create it.

## What Changes

- Both entries, W and B also work on a field that Aurelia does not observe, for components and services.
- The hook creates the observer only at the click or key, never by itself.
- Such a field stays "not observed" everywhere, also after the watch has ended.
- Where no observer is possible the entries stay away and the tooltip says why.
- Agents may do it only with "Let AI agents change the app" on.

**Aurelia 1:** same, through the ObserverLocator of the app.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `property-watch-and-break`: A watched field stays not observed; A reload creates no observer; Unobserved and unsupported properties; Watch subscription; Snapshot watch fields; Unavailable watch; Nested and getter watches; Watches end when DevTools closes
- `agent-tools`: Agents create no observer unasked

## Impact

- `src/hook/property-watch.ts`, `watch.ts`, `debug-values` (observe marks), `src/sidebar/observe-text.ts`, `property-list.ts`, `watch-keeper.ts`
- Bytes: measured in a scratch build on top of R99/20: +352 in hook.js. Groups 8 and 9 together ended near 259,390 of 260,000.
