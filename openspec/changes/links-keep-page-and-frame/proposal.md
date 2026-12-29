## Why

Feature R101/11 (group 3, M). Depends on nothing.

The page counts component ids from 1 after each reload. Pointing at a Timeline row from before a reload can outline another component. And when only the iframe reloads, Store, Messaging and Profiler are not told: "Caused by" of an old record can select a row of the new page.

## What Changes

- A row from before a reload outlines nothing.
- A reload of the selected iframe counts as a new page in every tab, as a reload of the page does.
- An iframe that reloads is not "gone" while its app starts again.
- An old message, and a profile from before a reload, link no component.

**Aurelia 1:** the same.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `timeline-tab-ui`: Component link and hover highlight
- `frame-selection`: Reload of the selected frame, Reloaded frame starts its app late
- `messaging-tab`: Received by owner

## Impact

- `src/sidebar/sidebar-debug-host.ts`, `src/panel/panel-app.ts`, `src/panel/tabs/timeline-tab.ts|html`
- Bytes: none in the hook
