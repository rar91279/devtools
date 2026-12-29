## MODIFIED Requirements

### Requirement: Component link and hover highlight
The component link (and Alt+Enter on a row) SHALL call the shell's `selectComponent(componentId)`, which switches to the Components tab and selects and focuses the component's tree row. Each row of the current page, not of a loaded file, that has a `componentId` SHALL use the shared `highlight-source` attribute, so all of them follow the one `HighlightService`. The tab SHALL NOT call `highlight` directly.

#### Scenario: Link selects in Components
- **WHEN** the `<counter>` link is activated in the detail
- **THEN** the Components tab has `aria-selected="true"`, and the `counter` treeitem with that `componentId` has `aria-selected="true"` and focus

#### Scenario: Hover highlights
- **GIVEN** a fake host behind the real `HighlightService` and fake `requestAnimationFrame`
- **WHEN** a row with `componentId: 'aui-3'` is hovered, a frame runs, the row is left and another frame runs
- **THEN** the host receives `highlight({ componentId: 'aui-3' })`, then `highlight({ componentId: null })`, and a row without `componentId` requests nothing

#### Scenario: Row of an old page [unit]
- **WHEN** a row from before the reload is hovered or gets the focus
- **THEN** the host receives no `highlight` with its id
