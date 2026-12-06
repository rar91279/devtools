## ADDED Requirements

### Requirement: Aurelia 1 navigation rows read like Aurelia 2
On Aurelia 1 the Timeline SHALL show router navigations with the words of "Navigation row words" and the routed component in the Component column, and SHALL show no `pushState` row for a router link and no `popstate` row for Back.

#### Scenario: Two links [e2e]
- **WHEN** the user records on the v1 fixture and clicks About, then User 1
- **THEN** the list has exactly two "Navigating to" and two "Navigated to" rows, no `pushState` row, and "Navigated to /users/1" shows `user-detail` in the Component column; its `<user-detail>` link selects `user-detail` in Components

#### Scenario: Back [e2e]
- **WHEN** the user then goes back
- **THEN** a second "Navigated to /about" row is added and no `popstate` row
