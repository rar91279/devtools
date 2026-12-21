## ADDED Requirements

### Requirement: Provider and handler results are synchronous
When a plugin's `panel()` or `inspector()` returns a Promise (any value with a `then` function), the result SHALL be the error "<label>: panel() returned a Promise. Return the content synchronously." (or "inspector()"). When `onAction()` or `onEdit()` returns one, the result SHALL be an error naming the handler and saying that DevTools cannot wait for it. In both cases the Promise's rejection SHALL be caught.

#### Scenario: Async panel [unit]
- **WHEN** a plugin registers `panel: async () => ({ rows: [] })` and its panel is pulled
- **THEN** the result has an error that names `panel()` and no content

#### Scenario: Rejecting action [unit]
- **WHEN** `onAction` returns a rejected Promise
- **THEN** `runAction` returns an error naming `onAction()` and no unhandled rejection is raised
