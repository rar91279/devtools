## ADDED Requirements

### Requirement: Weak message payloads
The message log SHALL hold a raw payload weakly when it is an object or a function, so it never keeps a payload (for example a router navigation instruction with its page components) in memory. Once the payload is freed, console target `{ kind: 'message', seq }` SHALL return `not-found` and `getMessageJson(seq)` SHALL return `{ error: 'The payload is no longer in memory' }`. Primitive payloads SHALL be kept as they are.

#### Scenario: Freed payload (unit)
- **WHEN** a recorded object payload has been garbage collected
- **THEN** the console target returns `not-found` and `getMessageJson` returns `{ error: 'The payload is no longer in memory' }`
