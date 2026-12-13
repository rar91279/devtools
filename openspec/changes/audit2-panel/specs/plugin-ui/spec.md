## ADDED Requirements

### Requirement: Action errors belong to one plugin result
A plugin action error SHALL be cleared when the plugin content shows a result with another id, and SHALL stay when the same result is refreshed.

#### Scenario: Switch plugin [unit]
- **WHEN** an action of plugin result `a` failed with "Boom" and the content then shows result `b`
- **THEN** "Boom" is not shown

#### Scenario: Refresh after the action [unit]
- **WHEN** an action of result `a` failed and result `a` is refreshed
- **THEN** the error is still shown
