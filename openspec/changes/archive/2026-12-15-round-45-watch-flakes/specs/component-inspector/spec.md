## ADDED Requirements

### Requirement: Force a promise branch right after selection
When a `promise` template controller has just been selected and its Force line is shown, pressing Rejected SHALL force the Rejected branch of that controller: the pending and resolved views are removed, Rejected is pressed and the tree row shows the forced badge.

#### Scenario: Aurelia 2 promise forced Rejected [e2e]
- **GIVEN** the Aurelia 2 preview build `?branches` with the panel open
- **WHEN** the `promise` controller is selected and Rejected is pressed as soon as the Force line shows, 30 times in a row on a fresh DevTools each
- **THEN** every time the "branch pending" and "branch resolved" chips are gone, Rejected reads `aria-pressed="true"` and the selected row contains "forced"
