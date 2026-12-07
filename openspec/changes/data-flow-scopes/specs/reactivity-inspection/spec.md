## MODIFIED Requirements

### Requirement: Upstream and downstream hops
For a property bound from the parent, `from` SHALL start with the parent binding (component id and name, source property, source expression, mode) and continue while the source is an `AccessScope` of a bindable of that parent or passes through a repeat or `with` ("Template-controller hops"), at most 8 hops (`more` counts the rest). `to` SHALL list the component's own bindings that read the property: a child component (id, name, target property, mode, listeners) or an element (null id).

#### Scenario: Three levels [unit]
- **GIVEN** fakes `root.total` → `app.counter` (bindable) → `counter.value`
- **WHEN** `getDataFlow` is called for `counter`
- **THEN** `from` is `app · counter` then `root · total`

## ADDED Requirements

### Requirement: Template-controller hops
When the root name of a source resolves (Aurelia's own lookup order) to a repeat item or a `with` context, `from` SHALL add a hop for that template controller's `items` or `value` binding, with the owner component, the binding as written and its mode, and continue from that binding's source. A name that resolves to nothing the hook can own SHALL end the chain; on Aurelia 1 the owner SHALL never be "?".

#### Scenario: Through a repeat [unit]
- **GIVEN** user-card in the second of four views of `repeat.for="user of users"` in app, bound `name.bind="user.name"`
- **WHEN** `getDataFlow` is called for user-card
- **THEN** `from` is `app · user.name` then `app · users` with binding `repeat.for="user of users"` and note `item 2 of 4`

#### Scenario: Nested repeats [unit]
- **GIVEN** `repeat.for="team of teams"` then `repeat.for="u of team.members"` and `name.bind="u.name"`
- **WHEN** `getDataFlow` is called for the child in team 2, member 1 of 3
- **THEN** `from` is `u.name`, `team.members` (`item 1 of 3`), `teams` (`item 2 of 2`)

#### Scenario: Shadowed name [unit]
- **GIVEN** `repeat.for="users of groups"` while app also has `users`
- **WHEN** the child binds `name.bind="users.name"`
- **THEN** the second hop is `app · groups`, not `app · users`

#### Scenario: Aurelia 1 owner [unit]
- **WHEN** a v1 child in a repeat item binds `name.bind="user.name"`
- **THEN** the first hop names app, not "?", and the second is `app · users`

### Requirement: Item notes on template-controller hops
A template-controller hop SHALL carry a `note` from the view position in `Repeat.views`, never from `$index`: `item <i> of <n>`, plus `, key <key>` for a Map or keyed repeat; `<name> of item <i> of <n>` for a destructured or contextual name (a contextual name ends the chain); `read through with: <path>` for `with`. A literal iterable SHALL give a hop without a component that ends the chain.

#### Scenario: Map and contextual [unit]
- **WHEN** the child reads `k` of `[k, v] of roles` (item 2 of 4, key "admin"), or `$index` of item 3 of 50 with `contextual: false`
- **THEN** the notes are `key of item 2 of 4` and `$index of item 3 of 50`

#### Scenario: With after a value change [unit]
- **WHEN** a `with.bind="selected"` value changes (new scope, stale `view.scope`) and the child reads `name`
- **THEN** the hop is `app · selected` with note `read through with: selected.name`
