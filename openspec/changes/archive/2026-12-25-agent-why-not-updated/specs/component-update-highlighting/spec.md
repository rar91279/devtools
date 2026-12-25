## ADDED Requirements

### Requirement: Tracking for an agent
Updates SHALL also be tracked while an agent's Timeline recording runs, whatever Track updates says (see agent-tools). Tracked for the agent only, they SHALL draw no outline and push no `update-counts` event. Counting SHALL start anew when the user turns Track updates on, and turning it off SHALL not end the agent's tracking.

#### Scenario: Only the agent [unit]
- **WHEN** Track updates is off, an agent records and a component updates
- **THEN** its recent updates have the cause, and no outline is drawn and no count is pushed

#### Scenario: User joins [unit]
- **WHEN** the user turns Track updates on during that recording
- **THEN** the counts start at 0, and they stay on after the agent stops
