## Why

The round 26 QA run passed with three open points that matter to users or to test reliability. One Aurelia 1 test of 150 waited 15 s for a row that never came: the new row-wait diagnostics showed the hook with all 28 components, the panel with no rows and no tree-changed event, so the panel's first tree read on open missed and nothing read the tree again. A user who opens the panel early can get an empty Components tab until the page changes. The Aurelia 1 Messaging test presses Alt+C again for up to 10 s until the tab switches, so a real shortcut fault could pass on a retry. And the Aurelia 1 fixture kept 500 Store records after 399 clicks, which was not checked against the number of dispatches.

Roadmap feature id: `round-26-leftovers` (roadmap "Next: round 27", item 0). Dependencies: none; first in round 27. The fourth open point (archive the seven round 26 changes, mark their backlog rows done) was done in the planning step.

## What Changes

- The Components tab's first tree read on open retries like the read after a navigation: an unanswered read (no hook yet, or no app) reads again every `NAVIGATION_RETRY_MS` for up to `NAVIGATION_RETRIES` reads and stops at the first answer. One rule for open and navigation, no second timer. Reproduce first.
- The Aurelia 1 Messaging e2e presses Alt+C once, after the panel document has focus; if one press still misses, the shortcut is fixed (cause first).
- Count Aurelia 1 Store records per click; fix a duplicate record if there is one, else record that 500 is the buffer cap and change nothing.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-tree-ui`: ADDED "First tree read on open retries".

## Impact

`src/panel/tabs/components-tab.ts` (`attaching`, `loadComponentTree`), its unit spec, `e2e/tests/aurelia1-devtools.spec.ts` (Alt+C), the `ROW_LOOP=1` loop spec, possibly `src/hook/store.ts` or the v1 store patch if (c) finds a duplicate. No permission, dependency or pre-hook byte; not a recording path.
