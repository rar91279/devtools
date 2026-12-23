## ADDED Requirements

### Requirement: Reads after reopening wait for the state
Real-DevTools specs SHALL wait with a poll for state a reopened panel restores, and SHALL read an announcement from the live region of the surface that makes it, not from the first `role=status` in the panel.

#### Scenario: Columns kept after reopening [e2e]
- **WHEN** the Table columns spec reopens the panel on a new page
- **THEN** the Messaging subscriber detail and the Router history columns are each checked with a poll

#### Scenario: Performance track announcement [e2e]
- **WHEN** the performance track is turned on in Settings while another tab has a status line
- **THEN** the spec reads "Aurelia performance track on" from the Settings dialog's own status line
