## MODIFIED Requirements

### Requirement: Shell selects a component by id
The panel shell SHALL expose `selectComponent(componentId)` for other tabs. It SHALL switch to the Components tab and select, reveal and focus the tree row with that `componentId`; an id that is not in the current tree SHALL wait for one more tree read. The Router and Timeline tabs SHALL use only this method to link to a component, and the panel's `au-devtools:open-panel` handler SHALL call it with the message's `componentId`.

#### Scenario: Another tab selects a component
- **WHEN** the Timeline tab is shown and `selectComponent(id)` is called with the id of the second `user-card`
- **THEN** the Components tab has `aria-selected="true"` and the row `tree-<id>` is `aria-selected="true"` and focused

#### Scenario: Open in Aurelia panel selects the tree row
- **WHEN** `panel-app` receives `{ type: 'au-devtools:open-panel', tabId: <inspected tab>, componentId: 'aui-N' }` (unit test with a fake debug host whose snapshot contains `aui-N`)
- **THEN** the handler calls `selectComponent('aui-N')`, row `tree-aui-N` has `aria-selected="true"` with its ancestors expanded, `document.activeElement.id` is `tree-aui-N`, and `selectComponentByKey` is called once with `'aui-N'`

## ADDED Requirements

### Requirement: Unknown id waits for one more tree
For an id that is not in the current tree, `selectComponent` SHALL keep the id as the pending selection and read the tree once more. When the new tree has the id it SHALL select that row; otherwise it SHALL keep the current selection and announce "This component is no longer on the page.".

#### Scenario: Link right after a navigation [unit]
- **GIVEN** the tree snapshot does not contain `aui-9`
- **WHEN** `selectComponent('aui-9')` is called and the next tree read contains `aui-9`
- **THEN** the tree is read exactly once more and row `tree-aui-9` is `aria-selected="true"`

#### Scenario: Gone after the retry [unit]
- **WHEN** `selectComponent('aui-9')` is called and the next tree read does not contain it
- **THEN** the selected row is unchanged and the live region says "This component is no longer on the page."

#### Scenario: Timeline link after a click on User 1 [e2e]
- **WHEN** the user clicks User 1 in the app and within 100 ms activates the "Navigated to /users/1" row's component link in the Timeline
- **THEN** the Components tab selects `user-detail`
