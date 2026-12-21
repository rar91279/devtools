## MODIFIED Requirements

### Requirement: Store tab placement
The Store tab SHALL exist only in the Aurelia panel, never in the Elements sidebar, and only while an app of the inspected frame has a store (see `devtools-panel` "Tabs the page can use"). Its layout SHALL use the shared split pane: store picker and action log on the left (top when stacked), state of the selected entry on the right (bottom when stacked). The status bar SHALL show "N actions" for this page's actions and, while Preserve log keeps actions from before a reload, "N before reload" for those.

#### Scenario: Tab is in the panel only
- **WHEN** `panel.html` and `sidebar.html` are loaded with a debug host that reports a store
- **THEN** the panel has a `tab` named "Store" whose panel contains a `listbox` named "Actions for store default", and the sidebar has neither

#### Scenario: No store
- **WHEN** `getApps()` reports no store for any app
- **THEN** the panel has no Store tab

#### Scenario: Narrow panel stacks
- **WHEN** the panel is narrower than 720px
- **THEN** the action log and the state pane are stacked vertically with a `separator` between them, and the page has no horizontal scroll
