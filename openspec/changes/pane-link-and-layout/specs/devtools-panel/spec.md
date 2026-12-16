## MODIFIED Requirements

### Requirement: Open-panel request handling
The devtools page SHALL bring the panel to front with `panel.show()` only for `inspectAurelia()` from the Console, the one DevTools-dispatched user action Chrome runs it in, and SHALL answer no `au-devtools:open-panel` runtime message.

#### Scenario: Panel shown on request
- **WHEN** the devtools page gets an `inspect-request` event from `inspectAurelia()` for its inspected tab and the panel handle has `show`
- **THEN** `show()` is called once (unit test with a `chrome` mock)

#### Scenario: Message for another tab is ignored
- **WHEN** an `au-devtools:open-panel` runtime message arrives, for any tab
- **THEN** `show()` is not called and no open request is handed to the panel

### Requirement: Panel preselects the requested component
The panel page SHALL take the open request the devtools page hands over (window key and event). When the request's `tabId` equals the inspected tab and it carries a `componentId`, the panel SHALL activate the Components tab and select that component through the existing `selectComponentByKey` inspector path. Requests for another tab, or without `componentId`, SHALL change nothing. The panel SHALL NOT listen for `au-devtools:open-panel` runtime messages.

#### Scenario: Component preselected
- **WHEN** `panel-app` gets the open request `{ type: 'au-devtools:open-panel', tabId: <inspected tab>, componentId: 'c7' }` (unit test with a fake debug host) while the Router tab is active
- **THEN** the Components tab is selected and `selectComponentByKey` is called once with `'c7'`

#### Scenario: Other tab ignored by the panel
- **WHEN** the same request carries another `tabId`
- **THEN** `selectComponentByKey` is not called and the active tab is unchanged
