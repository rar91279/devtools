## MODIFIED Requirements

### Requirement: Record origins setting
The panel's Settings > General SHALL show the checkbox "Record where actions and messages come from" with the hint "Adds a stack trace to each Store action and published message. Makes dispatch and publish slightly slower.", on by default and stored under the pref key `recordOrigins`. Its value SHALL be sent to the hook with `setOriginCapture` on connect, after a reload and on change. The Elements pane's Settings SHALL NOT show it.

#### Scenario: Pushed to the hook [unit]
- **WHEN** the user turns the setting on
- **THEN** the debug host calls `setOriginCapture(true)` and the pref `recordOrigins` is saved

#### Scenario: Never chosen [unit]
- **WHEN** nothing is stored under `recordOrigins`
- **THEN** the checkbox is on and the hook gets `setOriginCapture(true)`, also without an open panel

#### Scenario: Turned off before [unit]
- **WHEN** `false` is stored
- **THEN** it stays off
