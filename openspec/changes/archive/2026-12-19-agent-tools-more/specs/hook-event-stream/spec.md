## ADDED Requirements

### Requirement: Error values keep their cause
`sanitizeForTransport` SHALL copy an Error with its `cause`, when it has one, copied like any nested value (depth cap, `[Circular]`).

#### Scenario: Error value keeps its cause [unit]
- **WHEN** `sanitizeForTransport(new Error('a', { cause: new Error('b') }))` runs
- **THEN** the copy has `message` "a" and `cause.message` "b"
