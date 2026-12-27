## Context

`frameDetail`, `methodOf`, `foundMethod` and `getMemberSource` lead from a slow handler to its code since round 98. Ranked has none of it.

Contracts: `architecture.md` section 4. New in `types.ts`: nothing.

## Verify first

1. Which rows make the time of a component: hooks, compile, render. Only hooks are methods with code.
2. How the Store decides that the Timeline has nothing, and use the same check.

## Decisions

- "At least half" is measured with the own time of R99/1.
- Time of a step is its own time summed over all calls; "in 1 call" and "in 1 instance" for one.
- By instance, the count of instances is left out.
- A step without a method of the component (compile, render) gives the buttons of the class.
- The Waterfall stays the first view after Stop.

## Risks

- One more line in a detail that has several. It shows only when it holds the answer.
