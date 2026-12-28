## ADDED Requirements

### Requirement: A watched field stays not observed
A field whose observer only the hook created SHALL keep the "not observed" text in Reactivity, the dotted name and the mark of the closed section, during the watch and after it, because no view follows it.

#### Scenario: During and after [unit]
- **WHEN** Log changes is switched on for `internalNote` and later off
- **THEN** its row has `observe: 'none'` and the dotted name each time

### Requirement: A reload creates no observer
A watch that comes back after a reload SHALL NOT create an observer. When the field is not observed on the new page within 5 seconds, the watch SHALL be dropped.

#### Scenario: Field without observer [unit]
- **WHEN** `internalNote` logged changes and the page reloads
- **THEN** the field of the new page is still a data property and its row has no badge

## MODIFIED Requirements

### Requirement: Unobserved and unsupported properties
The hook SHALL create an observer only for a `setPropertyWatch` call with `create`, which a click or a key sends, for an own data field that Aurelia does not observe, with the app's ObserverLocator, never by reading or selecting. Without `create`, or where none is possible (frozen object, unobserved getter), `setPropertyWatch` SHALL return `{ error }` and leave the object untouched. For an unknown instance id it SHALL return `{ error }`.

#### Scenario: Property not observed
- **WHEN** a component with a plain field that no binding reads is selected, read and shown, and then Log changes is switched on for the field
- **THEN** the field is still a data property before, and after the switch its next change is logged

#### Scenario: Detached or unknown instance
- **WHEN** the instance id no longer resolves to an active controller
- **THEN** the call returns `{ error: 'This component is no longer on the page.' }`

#### Scenario: Frozen object [unit]
- **WHEN** the holder of the field is frozen
- **THEN** the call returns `{ error }`, and the object is unchanged

#### Scenario: Field in Chrome [e2e]
- **WHEN** Log changes is switched on for `internalNote` of `order-form` on both fixtures and code changes it
- **THEN** the console has the line

### Requirement: Watch subscription
The hook SHALL expose `setPropertyWatch(instanceId, prop, { log, break })`. For an Aurelia 2 component it subscribes one subscriber to the observer of the property when `log` or `break` is true and unsubscribes it when both are false, and it returns the resulting `{ log, break }`. A property SHALL have at most one subscriber from the hook at any time.

#### Scenario: Watch on subscribes once
- **WHEN** `setPropertyWatch('aui-3', 'value', { log: true, break: false })` is called twice for a component whose `$observers.value` exists
- **THEN** each call returns `{ log: true, break: false }` and the observer holds exactly one subscriber from the hook

#### Scenario: Watch off unsubscribes
- **WHEN** a watched property is set to `{ log: false, break: false }`
- **THEN** the call returns `{ log: false, break: false }` and the observer's subscriber record no longer contains the hook's subscriber (on the fixture, `$observers.value.subs.count` is back to its value before the watch)

#### Scenario: Switching modes keeps one subscriber
- **WHEN** a property with `{ log: true, break: false }` is set to `{ log: false, break: true }`
- **THEN** the observer still holds exactly one subscriber from the hook and later changes follow the break behaviour

### Requirement: Snapshot watch fields
Component info from the hook SHALL carry `watchable: boolean`, `watchReason?: string` and `watch: { log; break } | null` on each entry of `bindables` and `properties`, of the bindables of custom attributes, on nested rows and on Computed rows. `watchable` is true when the property has a subscribable observer or one can be created for it; otherwise `watchReason` is `getter` or `fixed`, which the panel puts into words.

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
- **THEN** the `name` row has `watchable: true`, and a key of a frozen object has `watchable: false` and `watchReason: 'fixed'`

### Requirement: Unavailable watch
A row with `watchable: false` SHALL not offer "Log changes to console" or "Pause when it changes" in its menu, and W and B on it SHALL do nothing. The `title` of its name SHALL say why, unless the name already says how Aurelia observes the property.

#### Scenario: Unobserved property
- **WHEN** the inspector shows a getter that is not observed, with `watchable: false`
- **THEN** its menu has no watch items, and pressing W on the row calls no host method

#### Scenario: Getter in Computed [unit]
- **WHEN** Computed shows `label`, a getter with `observe: 'none'` and `watchReason: 'getter'`
- **THEN** its name has the title "label is a getter that nothing observes. Its changes can be logged once a binding reads it." and no "Not observed" mark

#### Scenario: Value of a service [unit]
- **WHEN** State shows `total`, a getter that nothing observes
- **THEN** its name has the title "total is a getter that nothing observes. Its changes can be logged once a binding reads it.", and the name `maxTotal` of an expanded frozen object "Changes of maxTotal cannot be logged: it is read-only, not enumerable or in a frozen object."

### Requirement: Nested and getter watches
`setPropertyWatch(instanceId, path, state)` SHALL accept a path of property names (a single name as before), resolve it once to the object holding the last name and subscribe to that object's observer as "Unobserved and unsupported properties" says. Logs SHALL be labelled `<component>.<path>:`, and the inspector's watched count SHALL include nested and Computed watches.

#### Scenario: Nested change logged [unit]
- **WHEN** Log changes is on for `selectedUser.name` and the name changes
- **THEN** the page console gets one line starting `toggled-panel.selectedUser.name:`

#### Scenario: Nested key not observed [unit]
- **WHEN** the path's last key has no observer on its holder and the holder is an ordinary object
- **THEN** the call with `create` creates one and returns the state; without it, or on a frozen holder, it returns `{ error: 'selectedUser.age is not observed yet' }`

#### Scenario: Both fixtures [e2e]
- **WHEN** Log changes is turned on for `selectedUser.name` of `toggled-panel` on the v2 and the Aurelia 1 fixture and the name changes in the page
- **THEN** one console line with the path appears

### Requirement: Watches end when DevTools closes
When the hook receives the DevTools-closed message, it SHALL end every live component watch and every Log and Break watch, remove their listeners and keep no reference to the watched controllers. An observer that a click made for a field SHALL stay, because the page may use it by then.

#### Scenario: Break watch then close [unit]
- **WHEN** a Break watch is set on `counter.value`, the devtools-closed message arrives and `value` is written
- **THEN** no pause or log happens and the property's descriptor is the one before the watch

#### Scenario: Live watch then close [unit]
- **WHEN** `watchComponent` is active for a component and the devtools-closed message arrives
- **THEN** every observer it subscribed was unsubscribed once
