## Why
The user asked to check that the new search bar is "implemented properly and used consistently". The row looks the same in all panes, but Escape behaves in four different ways, two panes have no Find shortcut, and buttons vanish while there is text. Feature: search row, round 94 item 2. Depends on: `round-93-followups`.

## What Changes
- Escape, Enter, ArrowDown and the Find shortcut live in the shared `search-row`; the tabs only say how to focus their list and, where the search steps, how to step.
- One rule each for icon position, Expand all, narrow width, words and marks, in every pane.
- "Find in state" becomes "Filter state", because it hides rows.
- Regex also in i18n. "Framework" also in the search row in Messaging. "Untranslated only" moves into the i18n search row.
- "Components only" is a chip with words when there is room.

Aurelia 1 and 2: the same.

## Capabilities
### Modified Capabilities
- `ui-theme`, `devtools-panel`, `component-tree-ui`, `store-tab`, `messaging-tab`, `i18n-tab`, `component-inspector`.

## Impact
`search-row.ts|html`, `search.css`, `component-search.html`, `command-palette.*` and every tab with a search. 0 hook bytes.
