## ADDED Requirements

### Requirement: Forced badge
While a template controller is forced from the inspector, its tree row SHALL show the badge "forced" with the title "Branch forced by Aurelia DevTools; Restore in the inspector", and the badge SHALL go when the controller is restored.

#### Scenario: Badge follows the force [unit]
- **WHEN** an `if` row is forced and then restored
- **THEN** the row shows "forced" while forced and no "forced" badge after Restore
