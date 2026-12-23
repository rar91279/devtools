## ADDED Requirements

### Requirement: Data flow through virtual-repeat
`from` and `to` SHALL pass through a `virtual-repeat` as through a `repeat`, with the binding written as `virtual-repeat.for="<declaration>"` and the item's number from `$index` and `$length` (Aurelia 1: the length of its `items`), since its `views` hold only the rendered rows. `$previous` SHALL end an upstream chain like the other contextual values. Aurelia 1 and Aurelia 2.

#### Scenario: Upstream [unit]
- **GIVEN** `<user-card virtual-repeat.for="user of users" name.bind="user.name">` in app, its binding without `targetProperty`, the card at `$index` 41 of 1000
- **WHEN** `getDataFlow` runs for that card
- **THEN** `from` is `app · user.name` then `app · users` with `virtual-repeat.for="user of users"` and the note `item 42 of 1000`

#### Scenario: Downstream [unit]
- **WHEN** `getDataFlow` runs for app's `users`
- **THEN** `to` holds `virtual-repeat · user of users` and, at depth 1, `user-card · name`

#### Scenario: Previous item ends the chain [unit]
- **WHEN** a child binds `before.bind="$previous"` inside a repeat
- **THEN** the last hop has the note `$previous of item <i> of <n>`

## MODIFIED Requirements

### Requirement: Item notes on template-controller hops
A template-controller hop SHALL carry a `note` from the view position in `Repeat.views`, never from `$index` (except through `virtual-repeat`): `item <i> of <n>`, plus `, key <key>` for a Map or keyed repeat; `<name> of item <i> of <n>` for a destructured or contextual name (a contextual name ends the chain); `read through with: <path>` for `with`. A literal iterable SHALL give a hop without a component that ends the chain.

#### Scenario: Map and contextual [unit]
- **WHEN** the child reads `k` of `[k, v] of roles` (item 2 of 4, key "admin"), or `$index` of item 3 of 50 with `contextual: false`
- **THEN** the notes are `key of item 2 of 4` and `$index of item 3 of 50`

#### Scenario: With after a value change [unit]
- **WHEN** a `with.bind="selected"` value changes (new scope, stale `view.scope`) and the child reads `name`
- **THEN** the hop is `app · selected` with note `read through with: selected.name`
