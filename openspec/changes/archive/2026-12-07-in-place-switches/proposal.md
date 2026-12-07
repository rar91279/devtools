## Why

Features that are off by default are found only in Settings, a complaint users of other framework devtools share. Hiding rows needs three separate Settings checkboxes; there is no way to expand or collapse the whole tree; the inspector shows no Updates section while Track updates is off, so nothing says it exists; Store "Dispatched from" and Messaging "Published from" send the user to Settings for one checkbox; and the note "The selected component is hidden by a tree setting." offers no way out. Round-11 candidates 2 and 3, round 15 draft item 4.

Roadmap feature id: `in-place-switches` (roadmap "Next: round 15", item 2; architecture §21 R15-2).
Dependencies: none.

## What Changes

- Components toolbar: a "Components only" checkbox (turns the three tree Hide settings on or off together) and the buttons "Expand all" and "Collapse all".
- Inspector (Aurelia 2): with Track updates off, the "Updates" section says "Track updates is off." with a "Turn on" button.
- Store and Messaging: "Record origins" in place of "Open Settings" when no stack was recorded.
- Hidden-selection note: a "Show it" button.

Aurelia 1: Components only, Expand all, Collapse all, Record origins and Show it work the same; the Updates section stays absent (Track updates needs Aurelia 2).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-tree-ui`: ADDED "Components only switch", "Expand all and Collapse all", "Show a hidden selection".
- `component-inspector`: MODIFIED "Updates section".
- `store-tab`: MODIFIED "Dispatched from without a stack"; ADDED "Record origins from the Store".
- `messaging-tab`: MODIFIED "Published from"; ADDED "Record origins from Messaging".

## Impact

`src/panel/tabs/components-tab.ts|html`, `src/sidebar/components/tree-view.ts` (expand/collapse all), `src/sidebar/components/inspector-view.ts|html`, `src/panel/tabs/store-tab.ts|html`, `src/panel/tabs/messaging-tab.ts|html`, `src/sidebar/preferences.ts` (no new key), `src/panel/tabs/components-tab.css` or the tab's CSS, unit tests for each, `e2e/tests/tree-settings-devtools.spec.ts`, `e2e/tests/store-devtools.spec.ts`. User guide "Component tree", "Store", "Messaging", "Settings"; Antora `components.adoc`, `store.adoc`, `messaging.adoc`, `settings.adoc`.
