## MODIFIED Requirements

### Requirement: Last active tab is remembered
The panel SHALL persist the active tab id and restore it on the next load, falling back to Overview for missing or unknown values.

#### Scenario: Restore the last tab
- **WHEN** the user selects Router and reloads `panel.html`
- **THEN** the Router tab is selected after load

#### Scenario: Invalid stored value
- **WHEN** the stored tab value is "bogus"
- **THEN** Overview is selected and no error is thrown

#### Scenario: No stored tab [unit]
- **WHEN** the panel loads with no stored tab on a detected page
- **THEN** Overview is selected

#### Scenario: Fresh panel in Chrome [e2e]
- **WHEN** DevTools opens the Aurelia panel for the first time on the v2 and v1 fixtures
- **THEN** the Overview tab is selected and its app section is shown
