## ADDED Requirements

### Requirement: Host tag of a component used under another name
The tree snapshot SHALL carry a component's host tag in `tag` when the host element's tag differs from the registered name (Aurelia 1 `<require as>`), and SHALL leave `tag` unset when they are equal or the component is containerless.

#### Scenario: Aurelia 1 require as [unit]
- **WHEN** a v1 controller's host is `<person-card>` and its `behavior.elementName` is `user-card`
- **THEN** its node has `name` "user-card" and `tag` "person-card"

#### Scenario: Same name or containerless [unit]
- **WHEN** the host tag equals the registered name, or the controller is containerless
- **THEN** its node has no `tag`
