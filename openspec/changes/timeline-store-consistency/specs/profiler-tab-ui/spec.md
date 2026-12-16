## ADDED Requirements

### Requirement: One own time per Ranked row
Selecting a Ranked row (not grouped) SHALL show as the first "Selected row" line `<name> · own <the list's Own time> in this activity` (with waiting and request parts like the row's accessible name), so the list and the Selected row show the same text for the same quantity. When the component has an activation in the activity, its activation line SHALL follow, with the activation's own time labelled by that line.

#### Scenario: Own time of all the component's rows [unit]
- **GIVEN** an activity where `about-page` has a 0.2 ms template compile row and a 0.4 ms activation
- **WHEN** its Ranked row (Own time "0.6 ms") is selected
- **THEN** the Selected row lines are `about-page · own 0.6 ms in this activity` and `about-page · activate · 0.4 ms · own 0.4 ms · Aurelia 0.4 ms`

#### Scenario: Same number on the fixture [e2e]
- **WHEN** a navigation to About is recorded on the v2 fixture and the `about-page` Ranked row is selected
- **THEN** the first Selected row line shows the row's Own time text followed by "in this activity"
