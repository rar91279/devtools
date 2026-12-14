## Why

The second read-only audit (2026-12-14, `audit-round-39.md`, change `audit2-panel`) found four panel state defects:
- Audit 6: on a Mac, Option+letter types a character. The shell's Alt+P/H/U (`src/sidebar/devtools-shell.ts`) and the inspector's Alt+E/O/S (`src/sidebar/components/inspector-view.ts`) do not check for a text field, so typing such a character in a field (Evaluate, filters, the value editor) toggles the picker or highlights, or opens Sources, and the character is lost (`preventDefault`).
- Audit 9: the Memory tab (`src/panel/tabs/memory-tab.ts`) polls page memory for one snapshot only; a second snapshot stops polling for the first, which stays "Measuring…". Clear is enabled while a snapshot is being taken, so a late answer can land on a new snapshot with the same number.
- Audit 12: `selectComponentByKey` (`src/sidebar/sidebar-debug-host.ts`) applies every answer, so with fast tree clicks (`panel-app.ts`, `components-tab.ts`) an older answer arriving last wins and the inspector shows the earlier row.
- Audit 18: a plugin action error (`src/sidebar/components/plugin-content.ts`) stays on screen after switching to another plugin section.

Roadmap feature id: `audit2-panel` (roadmap "Next: round 39", item 4). Dependencies: none.

## What Changes

- Alt shortcuts do nothing while focus is in a text field.
- Every snapshot still measuring gets the page memory answer; Clear is disabled while a snapshot is being taken.
- A superseded `selectComponentByKey` answer is dropped.
- A plugin action error is cleared when the plugin content changes to another result id.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-highlight-ui`: Alt shortcuts ignore typing.
- `memory-tab`: measuring for every snapshot; Clear waits for the snapshot.
- `component-tree-ui`: the last tree choice wins.
- `plugin-ui`: action errors belong to one plugin result.

## Impact

`src/sidebar/devtools-shell.ts`, `src/sidebar/components/inspector-view.ts`, `src/panel/tabs/memory-tab.ts|html`, `src/sidebar/sidebar-debug-host.ts`, `src/sidebar/components/plugin-content.ts`, matching unit specs. No hook, pre-hook, manifest, permission or dependency change.
