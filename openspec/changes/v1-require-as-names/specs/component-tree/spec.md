## ADDED Requirements

### Requirement: Host tag of a component used under another name
The tree snapshot SHALL carry a custom element's host tag in `tag` when the template wrote it under another name than the registered one (Aurelia 1 `<require as>`, Aurelia 2 `<import as>` or `aliases`), and SHALL leave `tag` unset when the tag equals the registered name, the component is containerless, it is a root, its host is not its own (Aurelia 1 routed or composed content) or the host tag has no hyphen (`as-element`). The inspector's component info SHALL carry the same `tag`.

#### Scenario: Aurelia 1 require as [unit]
- **WHEN** a v1 controller's host is `<person-card>`, owned by it (`au.controller`), and its `behavior.elementName` is `user-card`
- **THEN** its node has `name` "user-card" and `tag` "person-card"

#### Scenario: Same name or containerless [unit]
- **WHEN** the host tag equals the registered name, the controller is containerless, the host is an `as-element` `<div>` or the host belongs to another controller
- **THEN** its node has no `tag`

#### Scenario: Aurelia 2 alias [unit]
- **WHEN** an Aurelia 2 element `user-card` with the alias `person-card` is rendered as `<person-card>`
- **THEN** its node and its inspector info have `tag` "person-card", while a root, a `<user-card>` and `au-compose` content have none
