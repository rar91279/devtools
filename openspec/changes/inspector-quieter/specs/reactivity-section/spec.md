## ADDED Requirements

### Requirement: Reactivity section title
The Reactivity section header SHALL have the title "Where each value comes from and what it updates, as of the last change".

#### Scenario: Title [unit]
- **WHEN** the section is shown
- **THEN** its header button has that title

## MODIFIED Requirements

### Requirement: Data flow states
Loading SHALL dim the previous rows with the busy bar; an error SHALL show a `state-notice` with Retry; a component with no rows SHALL show "This component has no bound or observed properties."; a stale component SHALL keep its last rows. The header title SHALL be the one in "Reactivity section title".

#### Scenario: Empty [unit]
- **WHEN** `getDataFlow` returns no chains
- **THEN** the section shows "This component has no bound or observed properties."
