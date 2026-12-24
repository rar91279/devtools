## ADDED Requirements

### Requirement: Creation steps while recording
While a profile records, the hook SHALL also time `hydrating`, `hydrated` and `created` on Aurelia 2 and `created` on Aurelia 1, and the constructor on both, as hook spans of their component. A constructor under the clock's resolution SHALL give no span. The wrappers SHALL exist only while recording and SHALL be gone after it.

#### Scenario: Aurelia 2 [unit]
- **WHEN** a component with `hydrating` and `created` is created while recording
- **THEN** both spans carry its component id and stand before `binding`

#### Scenario: Aurelia 1 [unit]
- **WHEN** a component with `created` is composed while recording
- **THEN** the span stands before `bind`

#### Scenario: After the recording [unit]
- **WHEN** the recording stops
- **THEN** the class has its own methods again
