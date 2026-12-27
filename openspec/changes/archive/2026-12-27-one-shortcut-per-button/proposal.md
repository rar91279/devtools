## Why
The keys for Sources, Editor and Select in Components work only in some tabs, and one tab ignores them while typing and the next does not. Feature: round 98 item 17, audit group 2. Depends on: `one-list-keys`, `one-detail-head`.

## What Changes
- A key presses the visible button of the current details, in every tab: Alt+O Sources, Alt+Shift+O Editor, Alt+C Select in Components, Alt+E Elements, Alt+L Log to console.
- Ctrl+L clears and Ctrl+E records in every tab that has the button.
- No Alt key acts while the user types.
- The table of the guide lists the keys that already exist: F2, Shift+F10, `+` `-` `0`, Shift+click on a stack frame.

## Capabilities
### Modified Capabilities
- `devtools-panel`, `panel-router-tab`, `store-tab`.

## Impact
`src/shared/shortcuts.ts`, one listener in the panel, `router-tab.ts`, `messaging-tab.ts`, `timeline-tab.ts`, `store-tab.ts`, `inspector-view.ts`; shortcuts.adoc and the shortcut table in Settings (one list).
