## ADDED Requirements

### Requirement: Built-in values are readable
The inspector, the Store and Messaging payloads and Copy SHALL show a `Date` as `Date <ISO text>` (an invalid date as `Invalid Date`), a `RegExp` as its source with flags, a `URL` as `URL <href>` and an `Error` as `<name>: <message>` (only the name when the message is empty), also inside one-line previews of objects, on Aurelia 1 and Aurelia 2.

#### Scenario: Preview texts [unit]
- **WHEN** `previewValue` gets `new Date(Date.UTC(2026, 11, 7, 10))`, `/a+/g`, `new URL('https://example.com/a?b=1')`, `new TypeError('boom')` and `new Error('')`
- **THEN** it returns `Date 2026-12-07T10:00:00.000Z`, `/a+/g`, `URL https://example.com/a?b=1`, `TypeError: boom` and `Error`

#### Scenario: Invalid date [unit]
- **WHEN** `previewValue` gets `new Date('x')`
- **THEN** it returns `Invalid Date`

#### Scenario: Nested preview [unit]
- **WHEN** `previewValue` gets `{ created: new Date(0) }`
- **THEN** it returns `{created: Date 1970-01-01T00:00:00.000Z}`

#### Scenario: Payload and Copy [unit]
- **WHEN** `sanitizeForTransport(new Date(0))`, `toJson(/a/g)` and `toJson(new TypeError('x'))` run
- **THEN** they give `"1970-01-01T00:00:00.000Z"`, `"/a/g"` and JSON with `name` "TypeError" and `message` "x"

### Requirement: Built-in value rows
Date, RegExp and URL rows SHALL NOT be expandable or editable. An Error row SHALL expand to read-only rows `name`, `message`, `stack` and, when set, `cause`.

#### Scenario: Date row is a leaf [unit]
- **WHEN** a component property holds `new Date(0)` and the hook describes it
- **THEN** the row has `canExpand: false`, `canEdit: false` and the value `Date 1970-01-01T00:00:00.000Z`

#### Scenario: Error row expands [unit]
- **WHEN** a property holds `new TypeError('boom', { cause: 'x' })` and the user expands it
- **THEN** the rows are `name`, `message`, `stack` and `cause`, none editable

#### Scenario: In Chrome [e2e]
- **WHEN** the user selects the fixture component `plain-note` (Aurelia 1 and 2) whose `createdAt` is `new Date(Date.UTC(2026, 11, 7, 10))`
- **THEN** the inspector row `createdAt` reads `Date 2026-12-07T10:00:00.000Z` and has no expand arrow
