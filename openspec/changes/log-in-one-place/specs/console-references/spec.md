## ADDED Requirements

### Requirement: Log to console is the first menu entry
Wherever a detail or row offers "Log to console" it SHALL be the first entry of its "More actions" menu, and no button. Alt+L SHALL run it with the menu closed for the selected component, service, message and subscriber. The result of Evaluate SHALL keep its button.

#### Scenario: Closed menu [unit]
- **WHEN** a message is selected, its menu is closed and the user presses Alt+L
- **THEN** its payload is logged once

#### Scenario: First entry [unit]
- **WHEN** the menu of a component, a service, a message, a subscriber, a leak row or a value row is open
- **THEN** its first entry is "Log to console"

## MODIFIED Requirements

### Requirement: Log targets per surface
Rows SHALL offer "Log to console" in Bindables, Properties, Repeat context, Custom attributes, Computed, Services State, Store state and the payload of a message, and nowhere else. The inspector's More actions menu SHALL offer it (Alt+L) for the whole view-model. Services SHALL offer it (Alt+L) for a created service. Labels SHALL be `<name>.path`, `Services › <registration>[.path]` or `Store <name> › path`.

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
