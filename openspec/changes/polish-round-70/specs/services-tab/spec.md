## MODIFIED Requirements

### Requirement: Detail header state text
The registration detail header SHALL show the lifetime, for a singleton its state, the key kind when the Registration section is not shown, and "in <container>" as one muted text without a border joined with " · " ("singleton · created · in Root container"), at every panel width, ellipsized when narrow with the full text as its title.

#### Scenario: Narrow panel [unit]
- **WHEN** a created singleton is selected and the tab is narrower than the narrow breakpoint
- **THEN** the header text starts with "singleton · created", ends with "in Root container" and has no border

## ADDED Requirements

### Requirement: No Registration section for the key kind alone
When the key kind would be the only Registration fact and there is no "Registered in" list, the Registration section SHALL NOT show and the key kind SHALL be in the header text instead.

#### Scenario: Key kind only [unit]
- **WHEN** an app singleton `AuthService` with a class key, registered in one container, is selected
- **THEN** there is no Registration region and the header text contains "class · in Root container"

#### Scenario: More facts [unit]
- **WHEN** a framework `IEventAggregator` singleton is selected
- **THEN** the Registration region shows Origin "Aurelia" and Key kind, and the header text has no key kind
