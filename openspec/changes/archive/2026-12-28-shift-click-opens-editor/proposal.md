## Why

Feature R99/24 (group 9, review point 12, S). Depends on no other change of this round.

From the page to the editor takes three steps: pick, look, press Editor. Shift+click means "open in the editor" on stack frames already.

## What Changes

- Shift+click in the picker selects the component and opens it in the editor.
- The strip says so: `Click a component on the page. Shift+click opens it in the editor. Esc to cancel.`

**Aurelia 1:** same.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `component-highlight-ui`: Shift and click opens the editor; Picker instruction strip
- `component-overlay`: Picker click and cancel

## Impact

- `src/hook/overlay.ts` (`onClick`), `src/shared/types.ts`, `sidebar-debug-host.ts`, `devtools-shell.ts`, `panel-app.html:69`, `sidebar-app.html:45`
- Bytes: scratch build: +17 in hook.js.
