## Why

The user wants to explore a button that opens the reactivity graph on click in a bigger view with real SVG (2026-12-23). The earlier graph (commits 95142363 and 51862e58, removed in 3d8bfc26) sat in the narrow inspector and needed the guide to read. A prototype lets the user try the idea before anything is built. Round 92 item 3.

## What Changes

- One self-contained interactive page, `docs/team/prototypes/reactivity-graph.html`.
- One design note, `docs/team/reactivity-graph-exploration.md`, with costs, open points and an honest recommendation.
- No product code. The user decides after trying it.

## Capabilities

### Modified Capabilities
- `release-packaging`: design prototypes stay out of the build.

## Impact

Two files under `docs/team`. 0 hook bytes, 0 UI bytes. Aurelia 1: the note says what its data would allow. Dependencies: none; build it after `reactivity-row-chains`, so the prototype's inspector row looks like the new rows.
