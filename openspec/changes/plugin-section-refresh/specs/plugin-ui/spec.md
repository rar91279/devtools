## ADDED Requirements

### Requirement: Expanded plugin sections follow property changes
When the shown component's properties change, the inspector SHALL pull its expanded plugin sections again, at most once per 500 ms, and SHALL pull nothing for collapsed sections or for changes of other components.

#### Scenario: Two pushes, one pull [unit]
- **GIVEN** "Validation" is expanded for the selected component
- **WHEN** two property pushes for it arrive within 500 ms
- **THEN** `getPluginSections` is requested once, with only `au:validation`

#### Scenario: Collapsed costs nothing [unit]
- **WHEN** every plugin section is collapsed and a property push arrives
- **THEN** `getPluginSections` is not requested

#### Scenario: Other component [unit]
- **WHEN** a property push arrives for a component that is not shown
- **THEN** `getPluginSections` is not requested

#### Scenario: Validation follows typing [e2e]
- **WHEN** on the v2 fixture's forms page the user expands "Validation", runs Validate now with an empty name and then types a name
- **THEN** the section's Errors row changes without collapsing the section
