## Why

Feature R100/9 (group 3, review point 11, S). Depends on nothing.

`Log to console` is a button in two tabs and a menu entry in the others. The shortcut list repeats Alt+Enter five times.

## What Changes

- It is the first entry of the "…" menu everywhere: message, channel and leak check lose their button. Alt+L stays.
- The shortcut list has one line, `Alt+Enter`, "Any list row", "Same as a double-click". The tooltip of a row says where it leads. No key changes.

**Aurelia 1:** the same.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `console-references`: Log to console is the first menu entry; Log targets per surface
- `messaging-tab`: Listener actions; Message detail; Messages and Subscribers views; Tab-scoped keyboard shortcuts
- `leak-check`: Check results
- `devtools-panel`: Every double-click has a visible action and a key; A key presses the visible button; Keys in the graph and in More actions
- `component-inspector`: Header actions in words
- `property-watch-and-break`: Row actions menu; Row actions menu by keyboard

## Impact

- `src/panel/tabs/messaging-tab.ts|html`, `leak-check.html|ts`, `services-tab.html`, `src/sidebar/components/inspector-view.html`, `property-list.html`, `src/shared/shortcuts.ts`
- Bytes: 0 in the hook files.
