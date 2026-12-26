## ADDED Requirements

### Requirement: Set from on a change
The details of a Change row SHALL show "Set from <file>:<line>", with Open in Sources and Open in editor, when the line of app code that wrote the value is known, and nothing about it otherwise.

#### Scenario: Known writer [e2e]
- **WHEN** the Timeline records, `value` is watched and `App.increment` sets it
- **THEN** the details of its Change row read "Set from" with the original file and line

#### Scenario: Unknown writer [unit]
- **WHEN** a Change row has no stack
- **THEN** its details have no "Set from"
