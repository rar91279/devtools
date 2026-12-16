## MODIFIED Requirements

### Requirement: Shell selects a component by id
The panel shell SHALL expose `selectComponent(componentId)` for other tabs. It SHALL switch to the Components tab and select, reveal and focus the tree row with that `componentId`; an id that is not in the current tree SHALL wait for one more tree read. The Router and Timeline tabs SHALL use only this method to link to a component, and the panel's open request (handed over by the devtools page for `inspectAurelia()`) SHALL call it with the request's `componentId`.

#### Scenario: Another tab selects a component
- **WHEN** the Timeline tab is shown and `selectComponent(id)` is called with the id of the second `user-card`
- **THEN** the Components tab has `aria-selected="true"` and the row `tree-<id>` is `aria-selected="true"` and focused

#### Scenario: Open in Aurelia panel selects the tree row
- **WHEN** `panel-app` gets the open request `{ type: 'au-devtools:open-panel', tabId: <inspected tab>, componentId: 'aui-N' }` through its window event (unit test with a fake debug host whose snapshot contains `aui-N`)
- **THEN** it calls `selectComponent('aui-N')`, row `tree-aui-N` has `aria-selected="true"` with its ancestors expanded, `document.activeElement.id` is `tree-aui-N`, and `selectComponentByKey` is called once with `'aui-N'`
