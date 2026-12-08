## MODIFIED Requirements

### Requirement: Snapshot watch fields
Component info from the hook SHALL carry `watchable: boolean`, `watchReason?: string` and `watch: { log; break } | null` on each depth-0 entry of a custom element's `bindables` and `properties` and of each custom attribute's `bindables`, on each nested row of a component property whose holding object has a subscribable observer for its key, and on each Computed row. `watchable` is true only when that observer exists (`$observers` on Aurelia 2, `__observers__` on Aurelia 1).

#### Scenario: Observed and unobserved rows
- **WHEN** the inspector reads `counter`, where `value` is bound in its template and `note` is a plain field that no binding reads (added to the fixture by this change)
- **THEN** `value` has `watchable: true, watch: null`, and `note` has `watchable: false` and `watchReason` "note is not observed yet. Watch works once a binding reads it or it is @observable."

#### Scenario: Aurelia 1 rows
- **WHEN** the inspected component belongs to an Aurelia 1 app and `value` has an entry in `__observers__`
- **THEN** `value` has `watchable: true`, and a row without an observer has `watchable: false` with the not-observed reason

#### Scenario: State survives reselection
- **WHEN** Watch is on for `value`, the user selects another component and then reselects `counter`
- **THEN** the snapshot for `value` has `watch: { log: true, break: false }`

#### Scenario: Nested row with an observer [unit]
- **WHEN** `selectedUser` of `toggled-panel` is expanded and its `name` is bound in the template
- **THEN** the `name` row has `watchable: true`, and a nested key no binding reads has `watchable: false` with the not-observed reason

## ADDED Requirements

### Requirement: Nested and getter watches
`setPropertyWatch(instanceId, path, state)` SHALL accept a path of property names (a single name as before), resolve it once to the object holding the last name and subscribe to that object's existing observer, never creating one. Logs SHALL be labelled `<component>.<path>:`, and the inspector's watched count SHALL include nested and Computed watches.

#### Scenario: Nested change logged [unit]
- **WHEN** Log changes is on for `selectedUser.name` and the name changes
- **THEN** the page console gets one line starting `toggled-panel.selectedUser.name:`

#### Scenario: Nested key not observed [unit]
- **WHEN** the path's last key has no observer on its holder
- **THEN** the call returns `{ error: 'selectedUser.age is not observed yet' }` and no observer is created

#### Scenario: Both fixtures [e2e]
- **WHEN** Log changes is turned on for `selectedUser.name` of `toggled-panel` on the v2 and the Aurelia 1 fixture and the name changes in the page
- **THEN** one console line with the path appears

### Requirement: Nested watch stops when a parent is replaced
When a parent object on a watched path is replaced and its own observer reports it, the hook SHALL stop the watch and release its listeners, and the inspector SHALL announce "Stopped the watch on <path>: <segment> was replaced." once, where the detached message goes, and clear the row's badge. The watch SHALL NOT follow the new object.

#### Scenario: Parent replaced [unit]
- **WHEN** `selectedUser` is set to another object while `selectedUser.name` is watched
- **THEN** both listeners are released and the live region reads "Stopped the watch on selectedUser.name: selectedUser was replaced."
