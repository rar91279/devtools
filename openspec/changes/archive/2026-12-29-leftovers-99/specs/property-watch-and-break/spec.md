## MODIFIED Requirements

### Requirement: Snapshot watch fields
Component info from the hook SHALL carry `watchable: boolean`, `watchReason?: string` and `watch: { log; break } | null` on each entry of `bindables` and `properties`, of the bindables of custom attributes, on nested rows and on Computed rows. `watchable` is true when the property has a subscribable observer or one can be created for it; otherwise `watchReason` is `getter`, `frozen` (it cannot be written) or `fixed`, which the panel puts into words.

#### Scenario: Observed and unobserved rows
- **WHEN** the inspector reads `counter`, where `value` is bound in its template and `note` is a plain field that no binding reads (added to the fixture by this change)
- **THEN** `value` has `watchable: true, watch: null`, and `note` has `watchable: true, watch: null` and is still a data property

#### Scenario: Aurelia 1 rows
- **WHEN** the inspected component belongs to an Aurelia 1 app and `value` has an entry in `__observers__`
- **THEN** `value` has `watchable: true`, and an unobserved getter has `watchable: false` and `watchReason: 'getter'`

#### Scenario: State survives reselection
- **WHEN** Watch is on for `value`, the user selects another component and then reselects `counter`
- **THEN** the snapshot for `value` has `watch: { log: true, break: false }`

#### Scenario: Nested row with an observer [unit]
- **WHEN** `selectedUser` of `toggled-panel` is expanded and its `name` is bound in the template
- **THEN** the `name` row has `watchable: true`, and a key of a frozen object has `watchable: false` and `watchReason: 'frozen'`, one of a sealed object `'fixed'`
