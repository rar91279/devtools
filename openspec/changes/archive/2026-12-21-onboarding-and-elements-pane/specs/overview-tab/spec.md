## ADDED Requirements

### Requirement: Elements pane picker dismisses the first-run hint
Starting the picker in the Elements pane SHALL also store the first-run hint as dismissed, so the panel's Overview does not show it the next time the panel opens.

#### Scenario: Pane picker [unit]
- **WHEN** the user starts the picker in the Elements pane
- **THEN** `au-devtools.panel.first-run-hint` is `false`
