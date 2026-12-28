## MODIFIED Requirements

### Requirement: Log targets per surface
Rows SHALL offer "Log to console" in Bindables, Properties, Repeat context, Custom attributes, Computed, Services State and Store state, and nowhere else. The inspector's More actions menu SHALL offer it (Alt+L) for the whole view-model. Services SHALL offer it (Alt+L) for a created service. Labels SHALL be `<name>.path`, `Services › <registration>[.path]` or `Store <name> › path`.

#### Scenario: Component header logs the view-model
- **WHEN** the user chooses More actions > "Log to console" on `counter`
- **THEN** the page console gets `[Aurelia DevTools] <counter>` with the `counter` view-model

#### Scenario: Service state row
- **GIVEN** an instantiated service registration is selected in the Services tab
- **WHEN** the user logs its `user` state row
- **THEN** the label is `Services › <registration>.user` and the value is the live service instance's `user`

#### Scenario: Store state row
- **GIVEN** the Store tab shows the current state of store `default`
- **WHEN** the user logs the `user.profile` row
- **THEN** the label is `Store default › user.profile` and the value is read from the store's current state

#### Scenario: No action on description rows
- **WHEN** Lifecycle, Dependencies, Route, Template, Controller, Router-tab or Timeline rows are shown
- **THEN** they have no "Log to console" action
