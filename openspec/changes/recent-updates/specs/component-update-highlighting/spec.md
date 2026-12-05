## ADDED Requirements

### Requirement: Recent updates per component
While update highlighting is enabled, the hook SHALL keep for each counted component its last 20 updates (time and binding, no values). Turning the setting off, Clear counts and removing the component SHALL discard them. Nothing SHALL be kept while the setting is off.

#### Scenario: Ring of 20 [unit]
- **WHEN** a component's bindings update 25 times while enabled
- **THEN** `getRecentUpdates` returns 20 entries, newest first

#### Scenario: Nothing while off [unit]
- **WHEN** bindings update while the highlighter is disabled
- **THEN** `getRecentUpdates` returns an empty list

### Requirement: Describe recent updates
`getRecentUpdates(componentId)` SHALL return the entries newest first as `{ t, target, expression }`: `target` is "text" for a text node, `<name>.<property>` for a child component's bindable and `<tag>.<property>` for an element; `expression` is the unparsed binding expression cut to 120 characters. On Aurelia 1 it SHALL return `{ error: 'unsupported' }`.

#### Scenario: Description [unit]
- **WHEN** a content binding for `${value}` and a property binding `value.bind="user.name"` on an `input` update
- **THEN** the entries read `{ target: 'text', expression: 'value' }` and `{ target: 'input.value', expression: 'user.name' }`

### Requirement: Last update in update counts
Each `update-counts` event SHALL carry, for the ids it reports, the newest update as `last[id] = { target, expression }`.

#### Scenario: Last in the event [unit]
- **WHEN** a frame reports a new count for a component whose newest update is `text ← value`
- **THEN** the payload's `last` maps that id to `{ target: 'text', expression: 'value' }`
