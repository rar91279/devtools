## Why

Round 79 item G7 of `docs/team/parity-research-2026-12-21.md`: Vue loads huge trees progressively and React sends tree operations incrementally; our panel reads the whole serialised tree in one `inspectedWindow.eval` (`src/hook/tree.ts` has no depth limit, paging or lazy children; only the agent tree is capped at 2,000 nodes). Rendering is already virtualised (over 300 rows). Nobody has measured the read at 5,000 components (the HOOK_MEASURE tree read stops at `?many=1000` and records no payload size). The user's rule (2026-12-21): spike first, build progressive loading only if the measurement shows it is slow.

## What Changes

- A measurement, no product change: the tree read at `?many=5000` on both fixtures (the fixtures already render `?many=<n>` `many-item` rows): hook read time, serialised size, and the panel's time from opening the Components tab to the first rows.
- A fixed decision rule (design D2): slow means hook read median over 100 ms, or the serialised tree over 2 MB, or first rows after more than 1,000 ms in Chrome. Not slow: the result is recorded and the gap is closed as "measured, not needed". Slow: progressive loading is designed in this change's design (D3 sketch) and planned as its own change in the next round, because it changes the tree contract on both versions and needs real-Chrome numbers, which only QA takes.
- UX noise check: nothing visible changes.

## Capabilities

### New Capabilities
(none)

### Modified Capabilities
- `component-tree`: a measured cost bound for the tree read.

## Impact

`e2e/tests/hook-size.spec.ts` (HOOK_MEASURE: `?many=5000`, size, first rows), an opt-in unit bench `tests/hook-tree-bench.spec.ts` (skipped unless `TREE_BENCH=1`), `docs/team/backlog.md` (the result). 0 hook bytes. No dependency, permission or manifest change.
