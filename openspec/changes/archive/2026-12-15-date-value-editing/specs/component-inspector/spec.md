## MODIFIED Requirements

### Requirement: Built-in value rows
Date, RegExp and URL rows SHALL NOT be expandable. RegExp and URL rows SHALL NOT be editable; a Date row (Invalid Date included, also from another realm) SHALL have the type `date` and `canEdit: true` with its value text unchanged, and is edited as component-live-state "Date values are edited with a date and time field" describes. An Error row SHALL expand to read-only rows `name`, `message`, `stack` and, when set, `cause`.

#### Scenario: Date row is a leaf [unit]
- **WHEN** a component property holds `new Date(0)` and the hook describes it
- **THEN** the row has `canExpand: false`, `canEdit: true`, the type `date` and the value `Date 1970-01-01T00:00:00.000Z`

#### Scenario: Invalid and other-realm dates [unit]
- **WHEN** a property holds `new Date('x')`, and another holds a `Date` from an iframe
- **THEN** both rows have the type `date` and `canEdit: true`, with the values `Invalid Date` and `Date <ISO>`

#### Scenario: Error row expands [unit]
- **WHEN** a property holds `new TypeError('boom', { cause: 'x' })` and the user expands it
- **THEN** the rows are `name`, `message`, `stack` and `cause`, none editable

#### Scenario: In Chrome [e2e]
- **WHEN** the user selects the fixture component `plain-note` (Aurelia 1 and 2) whose `createdAt` is `new Date(Date.UTC(2026, 11, 7, 10))`
- **THEN** the inspector row `createdAt` reads `Date 2026-12-07T10:00:00.000Z`, has no expand arrow and has the title "Click to edit" on its value
