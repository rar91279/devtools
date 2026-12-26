## Why
Small texts and widths that mislead or hide the answer in Services, Memory, Messaging, Store, the graph and on the Editor buttons. Feature: round 97 item 9, points 10, 12 and 15 of the review; point 15 is the user's decision of 2026-12-26 and replaces the order of round 95. Depends on: `timeline-row-names` for the Store's tooltip to be useful.

## What Changes
- Services: "Used by" says that it counts components.
- Memory: "Check for leaks" comes first, "Collect garbage" moves into "More actions", the first-run text goes once there is a result.
- Messaging: the name gets the free width first. Editor buttons name the program. Store: framework frames and the double-click in words. Graph: the details do not cover the selected chain.

## Capabilities
### Modified Capabilities
- `services-tab`, `memory-tab`, `devtools-panel`, `messaging-tab`, `component-source-navigation`, `store-tab`, `reactivity-graph`, `component-inspector`, `leak-check`.

## Impact
Templates, styles and view-models of these tabs, `editor-opener.ts`. 0 hook bytes. The same on Aurelia 1 and 2; time travel where the store has it.
