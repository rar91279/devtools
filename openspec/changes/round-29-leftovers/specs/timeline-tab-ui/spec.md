## ADDED Requirements

### Requirement: First rows after Reload and record
After Reload and record the Timeline SHALL show every row the reloaded page recorded from its start, the first `page load` navigation included; when the panel's first read after the reload finds no hook or no rows, it SHALL read again until the hook answers or the navigation retry gives up.

#### Scenario: Empty first read [unit]
- **WHEN** the first buffer read after a reload answers with no rows and the next read answers with the `page load /` row
- **THEN** the Timeline list shows the `page load /` row

#### Scenario: Aurelia 1 initial route every time [e2e]
- **WHEN** the user presses Reload and record on the Aurelia 1 fixture, 25 times in a row
- **THEN** each time the Timeline shows "Navigation page load /"
