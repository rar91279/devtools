## Why

Feature R100/1 (group 1, review point 1, S). Depends on nothing.

A click on Editor that fails says so only to a screen reader in most tabs. You click again and again and never learn that the port is wrong.

## What Changes

- The left of the status bar shows `Could not open counter.ts in your editor: <reason>` until the next action.
- Hand-over messages such as the one for VS Code stand there for six seconds.
- The Elements pane and the Sources pane keep the line of the inspector.
- Not taken: a message for success.

**Aurelia 1:** the same.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `component-source-navigation`: A failed Editor click is visible in every tab
- `devtools-panel`: Status bar

## Impact

- `src/sidebar/editor-opener.ts`, `src/panel/panel-app.ts|html`, `src/panel/status.ts`, `src/shared/sentences.ts`
- Bytes: 0 in the hook files.
