## Why
A component inside an open dialog cannot be inspected: the pick ends without a selection, the tree and Ctrl+K do not know it. And the item text of a repeated component can show a secret that the page passes to it under a harmless name. Feature: round 98 item 1, review point 2 and the Hide values gap. Depends on: `hook-headroom-round-98`.

## What Changes
- The tree lists the component of each open dialog under its app, with a muted `dialog` beside the name. The picker and Ctrl+K then find it.
- In Plugins > Dialogs the name is a link, title `Select fixture-dialog in Components`.
- Item texts are also compared with the hidden values of the components around the repeat.

## Capabilities
### Modified Capabilities
- `component-tree`, `component-tree-ui`, `plugin-ui`, `agent-tools`.

## Impact
`src/hook/tree.ts`, `src/hook/item-text.ts`, `src/hook-plugins/agent.ts`, `src/shared/types.ts` (`ComponentNode.dialog`), `components-tab.ts`, `plugins-tab.ts`, `plugin-content.*`; components.adoc, plugins.adoc, picker.adoc, agent-tools.adoc.
