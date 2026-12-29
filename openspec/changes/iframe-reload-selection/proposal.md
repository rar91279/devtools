## Why

Feature R102/2 (group 2, S). Depends on nothing.

When only the selected iframe reloads, the Components tab keeps the id of the selected component. The new document counts its ids from 1 again, so the inspector can show another component without a word. The element picker also stays on until it is pressed again.

## What Changes

- The Components tab finds the component in the new document of the iframe by its path, as after a reload of the page, or selects nothing wrong.
- The picker ends, as after a reload of the page.
- The words stay the ones of a reload of the page.

**Aurelia 1:** the same; the frame can hold either version.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `component-tree-ui`: Selection is restored after a frame reload
- `component-highlight-ui`: Picking ends with the frame's document

## Impact

- `src/panel/tabs/components-tab.ts`, `src/sidebar/sidebar-debug-host.ts`, their tests, an e2e spec with an iframe
- No hook bytes
