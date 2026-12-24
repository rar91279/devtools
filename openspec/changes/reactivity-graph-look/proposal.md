## Why
The user: "let UX and DevEx experts check the new graph and give them more modern touch, should be still see as belonging to chrome dev tools", and "reactivity graph working nice, probably more style". Five box shapes in six colours read as a flowchart from an office program. Feature: reactivity graph, round 94 item 1, part two. Depends on: `reactivity-graph-answers`.

## What Changes
- One rounded box for all kinds, on a grid: a coloured dot, the name and the kind word on the first line, the value on the second, a reason on the third.
- Four role colours; magenta only for selection, focus and the lit chain.
- Opens at 100 %. The details column appears after a click.
- Calmer arrows; hover no longer dims the graph.

Aurelia 1: the same.

## Capabilities
### Modified Capabilities
- `reactivity-graph`, `ui-theme`.

## Impact
`graph-drawing.ts`, `graph-layout.ts`, `graph-canvas.ts`, `reactivity-graph.*`, `tokens.css` (`--graph-radius`, `--graph-surface`), `design-constraints.md`, the docs picture. 0 hook bytes, no dependency.
