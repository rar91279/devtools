## Why

Round 88 QA passed with no product defect. One full `bun test` run of four had 1 failure that the run did not name and that did not come back in three reruns (`docs/team/roadmap.md`, round 88 status). A unit test that fails once in four full runs hides real failures and makes every later QA run doubt its own result. The four finished round 88 changes were archived in the round 89 planning commit.

## What Changes

- Run the full unit suite at least five times with per-test failure output, name the failing test, find its cause (shared state between files, a timer, test order, a real GC or wall-clock dependency) and fix it in the test, or in the code when the code is wrong.
- If it never comes back in at least five full runs, record the runs and their counts in the design Results and stop; nothing else changes.
- A new requirement in `test-type-checks`: the full unit suite passes in five full runs in a row.

## Capabilities

### Modified Capabilities
- `test-type-checks`: the full unit suite is repeatable.

## Impact

Code: only the test (or the code) the hunt names; no product change expected. No hook bytes. No visible change.
