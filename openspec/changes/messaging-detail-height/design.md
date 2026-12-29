## Context

`minNow` and `maxStart` use `minStart` and `minEnd` for both directions; only `stackedStart` lowers the first one. `design-constraints.md` names 96 px as the least height of the tree.

Contracts: `architecture.md` section 4. New in `types.ts`: nothing.

## Verify first

1. Reproduce 26 px in a unit test with the sizes of the backlog.
2. `aria-valuemin` and `aria-valuemax` come from the same two values.
3. Before the first measure the start size is `stackedStart` or `minStart`; the requirement "Start size before the first measure" must hold: does the first layout jump when it is stacked?
4. A split lower than 192 px: the start pane keeps 96 px and the detail gets the rest. Is a share of the height better? Default: no.
5. CSS of a tab with a `min-height` of its own.

## Decisions

- One number in `split-pane.ts` for the least heights, no bindable for it.
- After the review: Services alone asks for 240 px as the height its start pane opens with (`stacked-least`), because two lists share that pane.

## Risks

- A tab whose stored height was limited until now opens with that height again. That is what the user dragged.
