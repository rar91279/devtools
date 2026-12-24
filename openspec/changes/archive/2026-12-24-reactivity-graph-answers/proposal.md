## Why
The graph gives a wrong answer to "what changes when I edit this", shows no value for getters, and leads nowhere to the code. These come before the new look, because a better looking wrong answer is worse. Feature: reactivity graph, round 94 item 1, part one. Depends on: `round-93-followups`.

## What Changes
- A two-way source stands under "Goes to" as well; a `fromView` source gets its arrow from the component to the parent.
- Getter boxes show the value the inspector already has.
- Sources and Editor in the details of callbacks, watchers and getters.
- The target of a page part is always readable (D3).
- Parts of the graph that hold a reason come first; the property choice marks properties with a reason.

Aurelia 1: the same, from the same snapshot.

## Capabilities
### Modified Capabilities
- `reactivity-graph`.

## Impact
`graph-model.ts`, `graph-layout.ts`, `reactivity-graph.*`, `components-tab.ts` (`graphSource`). 0 hook bytes.
