## Context

`agentRows` gives the rows, and `answered` in `agent-tools.ts` applies Hide values to the whole answer afterwards. A payload that is cut to a text before that would lose its keys, so a hidden value could stay in it.

Contracts: `architecture.md` section 4. New in `types.ts`: nothing.

## Verify first

1. A message of 1 MB: `rows` is as large. Reproduce it in a unit test.
2. `mask` runs after `agentRows`. Show with a test that a cut before it would leak.
3. `detail`, `title` and `stack` are bounded already (previews of 60 characters, cut stacks). If one is not, write it down.
4. The kit has no cut of its own; the one of `hook-agents` is in another script.

## Decisions

- `answered` hands its own mask over, and `agentRows` hides, turns into text and cuts in this order.
- An argument at the end, so an older plugin script ignores it and an older hook gives none; then the payload is hidden as today.
- Same number and same word as `messages`: 20,000 and `truncated`.
- `limit` and the number of rows stay.

## Risks

- The order of the arguments of `agentRows`: `warnings` passes fewer of them.
