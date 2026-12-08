## Why

The hook keeps every recorded Store state twice, as a JSON string and as its parsed copy, while the 8 MB budget counts only the string, so the real page memory is about twice the budget. The Store tab keeps every pushed state up to the Timeline buffer size (5000 records of up to 64 KB, up to about 320 MB in the panel). The soak heap check compares each minute with the first one, which can already be high, so only large growth fails it. Audit F4 (`docs/team/audit-perf-memory.md`) and backlog #130.

Roadmap feature id: `store-state-budget` (roadmap "Next: round 23", item 3; backlog #139, #130). Dependencies: `selection-and-search-evals` first (build order only); `list-render-cost` later edits `store-tab.ts` getters.

## What Changes

- Hook: each record keeps only its JSON string; the state is parsed where a record is read (`getStoreState`, `storeRoot`); the newest record's parsed state stays for the change count on the next push. The budget then counts what is kept.
- Panel: records older than the newest 50 drop their `state` and are marked `stateOmitted`; selecting one fetches its state once with the existing `fetchState` (user decision 2026-12-07: a short delay on old rows, default yes).
- Soak: the 2x heap check compares with the lowest reading so far.

## v1 behaviour

`aurelia-store` records go through the same `push` path; works as before.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `state-store-inspection`: ADDED "One copy of each kept state".
- `store-tab`: ADDED "Old rows fetch their state".
- `devtools-panel`: ADDED "Soak heap baseline".

## Impact

`src/hook/store.ts`, `src/panel/tabs/store-tab.ts`, `e2e/tests/soak.spec.ts`; unit tests; user guide and Antora Store page (one sentence). No new type, permission, dependency or pre-hook byte.
