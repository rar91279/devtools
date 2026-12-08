## Why

The round 25 QA run had two Aurelia 1 tests wait 10-15 s for a component row that never came: "Messaging publishes a JSON payload" (the `counter` row after the panel opened, full run) and Open in editor "attached row of message-log" (the `message-log` row after a router link, 1 of 3). Both passed every rerun. A missing row is a wrong Components tree for an Aurelia 1 user and a random failure for every Aurelia 1 e2e.

The other open points of that report are classified in the roadmap (round 26 "Item 0"): the Computed-row filter e2e goes into `member-sources`; the start-page router hooks and the Aurelia 1 `with` frame e2e are Post-RC1 rows; the archive and backlog marks are done; the soak length is a QA process note.

Roadmap feature id: `round-25-leftovers` (roadmap "Next: round 26", item 0). Dependencies: none; first in round 26.

## What Changes

- Reproduce first: count Aurelia 1 panels without the `counter` or `message-log` row, on the starting commit, with the hook's tree and the tree-changed count for each miss.
- Fix the cause found (design D1 lists the candidates in the order to check).
- Whatever the result: the e2e helpers that wait for a component row print the hook's tree and the tree-changed count when the wait fails, so a later miss names its cause.

## v1 behaviour

This change is about Aurelia 1. If the cause is shared tree code, the Aurelia 2 path gets the same fix and `failed-activation-row-devtools` must stay green.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-tree-ui`: ADDED "Aurelia 1 rows after the panel opens and after navigation".

## Impact

One of `src/hook/tree.ts` (`createTreeObserver`, `collectV1`), `src/hook/install.ts` (v1 roots, `aurelia-composed`), `src/panel/tabs/components-tab.ts`, decided by the reproduction; `e2e/helpers` (row wait diagnostics); a new e2e loop spec; unit tests. No permission, dependency or pre-hook byte.
