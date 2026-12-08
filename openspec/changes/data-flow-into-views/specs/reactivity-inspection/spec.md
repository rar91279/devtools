## ADDED Requirements

### Requirement: Downstream through template-controller views
When a binding that reads the property targets a template controller (`repeat`, `with`, `if`/`else`, `switch`, `promise`, `portal`), `to` SHALL add a hop for the controller and continue into its rendered views: a view binding SHALL count when its root name resolves to the value the controller carries or to the owner's property. View hops SHALL carry their depth. Identical view hops SHALL be grouped with the note `in each of <n> items`, and at most 200 views SHALL be read, then `and <n> more`.

#### Scenario: Repeat into a child [unit]
- **GIVEN** app renders `<user-card repeat.for="user of users" name.bind="user.name">` with 4 users
- **WHEN** `getDataFlow` runs for app's `users`
- **THEN** `to` holds `repeat · user of users` and, at depth 1, `user-card · name` with note `in each of 4 items`

#### Scenario: Cap [unit]
- **WHEN** a repeat renders 250 views
- **THEN** 200 views are read and the hops end with `and 50 more`

#### Scenario: Rendered branch only [unit]
- **WHEN** `if.bind="open"` renders its `else` view
- **THEN** only the `else` view's bindings are followed
