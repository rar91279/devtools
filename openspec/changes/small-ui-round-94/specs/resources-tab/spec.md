## ADDED Requirements

### Requirement: Not in use filter
The search row of Resources SHALL have a chip "Not in use" (`aria-pressed`, title "Show only resources that nothing on the page uses right now") next to "Framework". Pressed, only rows with 0 in the In use column SHALL be listed, combined with Framework and the text filter. Its state SHALL persist. When no row is left, the list SHALL say so and offer "Show all resources".

#### Scenario: Only unused [unit]
- **WHEN** `user-card` is used twice and `old-banner` 0 times and the chip is pressed
- **THEN** only `old-banner` is listed and the status bar counts one resource

#### Scenario: Nothing unused [unit]
- **WHEN** every listed resource is in use and the chip is pressed
- **THEN** the list says "Every resource shown here is in use." with "Show all resources"

#### Scenario: Both fixtures [e2e]
- **WHEN** the chip is pressed with Framework on, on the Aurelia 2 and the Aurelia 1 fixture
- **THEN** every listed row shows 0 in In use
