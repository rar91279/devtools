## MODIFIED Requirements

### Requirement: Comes from group
"Comes from" SHALL list the binding into the component and continue up through parents while the source is a bindable of the parent, or through the repeat or `with` that supplies the name, shown as "<owner> · <property>" with the binding as written and the item note (for example "app · users  repeat.for="user of users"  toView  item 2 of 4"), at most 8 hops, then "and <n> more". A bindable without a parent binding SHALL read "not bound (default value or a plain attribute)".

#### Scenario: Not bound [unit]
- **WHEN** a bindable has no binding from the parent
- **THEN** Comes from reads "not bound (default value or a plain attribute)"

#### Scenario: Repeat hop [e2e]
- **WHEN** the second user-card's `name` row is expanded on the v2 fixture (default and production builds)
- **THEN** Comes from shows "app · users" with "item 2 of 2" (the fixture has two users), and activating it selects app with the `users` row focused

#### Scenario: Map and with chips [e2e]
- **WHEN** a role-chip in the teams repeat and the role-chip in the `with` are inspected
- **THEN** the first shows a `key "…"` note and a `teams` hop, the second "read through with"

#### Scenario: Aurelia 1 [e2e]
- **WHEN** `getDataFlow` is called for the second user-card on the v1 fixture
- **THEN** its `name` chain is `app · user.name` then `app · users` with "item 2 of <n>", and no "?"
