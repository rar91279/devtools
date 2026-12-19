## ADDED Requirements

### Requirement: Warning counts per component
The hook SHALL answer `getWarningCounts()` with, per component id, the sum of the `count` of the recorded `warnings` rows that name that component; rows without a component SHALL be left out. Clearing the Timeline SHALL empty the answer. It SHALL read only rows the Warnings layer already recorded. Aurelia 1 and Aurelia 2.

#### Scenario: Counts per component [unit]
- **WHEN** the Warnings layer records one warning twice inside a lifecycle hook of `user-card` and one warning with no component
- **THEN** `getWarningCounts()` answers `{ <user-card id>: 2 }`

#### Scenario: Cleared with the Timeline [unit]
- **WHEN** the Timeline is cleared
- **THEN** `getWarningCounts()` answers `{}`
