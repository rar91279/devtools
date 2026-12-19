## ADDED Requirements

### Requirement: Sources pane Refresh with its word
The Sources pane toolbar SHALL use the shared Refresh button: the refresh icon with the word "Refresh", the accessible name "Refresh values", the title "Read values again from the page", disabled while no element is selected, followed by "Read only".

#### Scenario: Refresh button [unit]
- **WHEN** the Sources pane shows a component
- **THEN** the toolbar's first button is named "Refresh values", reads "Refresh", and the "Read only" note follows it

#### Scenario: No selection [unit]
- **WHEN** no element is selected
- **THEN** the "Refresh values" button is disabled
