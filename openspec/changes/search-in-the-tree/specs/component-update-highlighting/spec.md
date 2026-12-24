## MODIFIED Requirements
### Requirement: Clear counts in place
While Track updates is on, the Components search row SHALL show a "Clear counts" icon button after the expand button that calls `clearUpdateCounts()`, removes all count badges and announces "Update counts cleared"; it SHALL be disabled while every count is 0. While tracking is off it SHALL NOT be rendered. This SHALL hold on Aurelia 1 and Aurelia 2.

#### Scenario: Tracking off [unit]
- **WHEN** tracking is off on an Aurelia 2 page
- **THEN** there is no "Clear counts" button

#### Scenario: Aurelia 1 [unit]
- **WHEN** the Components tab renders for a shell reporting Aurelia 1 with tracking on
- **THEN** "Clear counts" is present
