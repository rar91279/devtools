## ADDED Requirements

### Requirement: Data flow through virtual-repeat
`from` and `to` SHALL pass through a `virtual-repeat` as through a `repeat`, with the binding written as `virtual-repeat.for="<declaration>"` and the item's number from `$index` and `$length`. `$previous` SHALL end an upstream chain like the other contextual values. Aurelia 1 and Aurelia 2.

#### Scenario: Upstream [unit]
- **GIVEN** `<user-card virtual-repeat.for="user of users" name.bind="user.name">` in app, its binding without `targetProperty`, the card at `$index` 41 of 1000
- **WHEN** `getDataFlow` runs for that card
- **THEN** `from` is `app · user.name` then `app · users` with `virtual-repeat.for="user of users"` and the note `item 42 of 1000`

#### Scenario: Downstream [unit]
- **WHEN** `getDataFlow` runs for app's `users`
- **THEN** `to` holds `virtual-repeat · user of users` and, at depth 1, `user-card · name`

#### Scenario: Previous item ends the chain [unit]
- **WHEN** a child binds `before.bind="$previous"` inside a repeat that turned it on
- **THEN** the last hop has the note `$previous of item <i> of <n>`
