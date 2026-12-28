## MODIFIED Requirements

### Requirement: Outline updates setting
Directly below "Track updates" Settings SHALL show a checkbox "Outline updates on the page" with the hint "Outlines a component on the page when it updates.", unchecked by default, disabled while Track updates is off, stored as `au-devtools.updateOutline` (`parseBoolean`, default false) and synced between surfaces. Toggling SHALL announce "Outline updates on" or "Outline updates off".

#### Scenario: Default and disabled [unit]
- **WHEN** nothing is stored and Track updates is off
- **THEN** "Outline updates on the page" is unchecked and disabled; checking Track updates enables it, still unchecked

#### Scenario: Synced [unit]
- **WHEN** a `storage` event sets `au-devtools.updateOutline` to "false"
- **THEN** the other surface shows it unchecked and calls `enableUpdateHighlight(true, false)` while Track updates is on
