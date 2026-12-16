## MODIFIED Requirements

### Requirement: Track updates setting
Settings > General SHALL contain a "Track updates" checkbox directly below "Highlight on hover", unchecked by default, with `aria-keyshortcuts="Alt+U"` and the hint "Counts updates in the tree and lists them under Updates. (Alt+U)". Toggling SHALL announce "Track updates on" or "Track updates off".

#### Scenario: Checkbox [unit]
- **WHEN** the Settings page is open in the panel
- **THEN** a checkbox named "Track updates" follows "Highlight on hover", unchecked, and checking it announces "Track updates on"

## ADDED Requirements

### Requirement: Outline updates setting
Directly below "Track updates" Settings SHALL show a checkbox "Outline updates on the page" with the hint "Outlines a component on the page when it re-renders.", unchecked by default, disabled while Track updates is off, stored as `au-devtools.updateOutline` (`parseBoolean`, default false) and synced between surfaces. Toggling SHALL announce "Outline updates on" or "Outline updates off".

#### Scenario: Default and disabled [unit]
- **WHEN** nothing is stored and Track updates is off
- **THEN** "Outline updates on the page" is unchecked and disabled; checking Track updates enables it, still unchecked

#### Scenario: Synced [unit]
- **WHEN** a `storage` event sets `au-devtools.updateOutline` to "false"
- **THEN** the other surface shows it unchecked and calls `enableUpdateHighlight(true, false)` while Track updates is on
