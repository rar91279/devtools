## ADDED Requirements

### Requirement: Provider and handler results are synchronous
When a plugin's `panel()`, `inspector()`, `onAction()` or `onEdit()` returns a Promise (any value with a `then` function), the result SHALL be the error "<label>: <name>() returned a Promise; return synchronously", and the Promise's rejection SHALL be caught. The short shared text keeps `hook.js` growth under 120 bytes.

#### Scenario: Async panel [unit]
- **WHEN** a plugin registers `panel: async () => ({ rows: [] })` and its panel is pulled
- **THEN** the result has an error that names `panel()` and no content

#### Scenario: Rejecting action [unit]
- **WHEN** `onAction` returns a rejected Promise
- **THEN** `runAction` returns an error naming `onAction()` and no unhandled rejection is raised
