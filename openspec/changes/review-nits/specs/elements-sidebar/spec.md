## ADDED Requirements

### Requirement: Hidden pane does not poll
While the Elements pane is hidden, it SHALL stop detection polling and pause the property and picker polls, and SHALL resume them when shown again, as the Aurelia panel does.

#### Scenario: Hidden and shown again [unit]
- **GIVEN** the pane is detected and watching a component through the fallback property poll
- **WHEN** it receives a hidden visibility event and 10 s pass
- **THEN** no detection eval and no property poll run, and after a visible event both run again
