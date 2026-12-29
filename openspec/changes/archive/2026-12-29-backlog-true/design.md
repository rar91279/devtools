## Context

The planner closed one row with proof: "No key opens a row of the property list" (round 98) was built by 3f8ebaad in round 99.

Contracts: `architecture.md` section 4. Nothing new in `types.ts`.

## Verify first

1. Go through every row with "open", "waits", "next in line" or no state, from the end of the file to the start.
2. Known pairs to look at: "Dispatched from says a template binding only…" (rounds 97 and 98); "An item text that changes alone" (97 and 98); "A plugin that an app adds itself is not in the Plugins line" (97 and 98); "Most time in" for agents (98, 99 and 100); the rows of the ten jobs on `template` and on the navigation; the numbers 1, 4 and 6 of "Waiting".
3. A row that only says "the open rows of round n" says nothing: remove it once those rows were checked.
4. The rows of round 102 have their final state.

## Decisions

- Closed means: state, commit or proof, in the row itself. No row is deleted, except a true duplicate, and then the other one names it.
- A row whose fault cannot be judged by reading stays open and says so.
- A decision of the user is never closed or changed.
- No new plan and no code. A fault found on the way gets a row.

## Risks

- A row closed by mistake is lost. When in doubt it stays open.
