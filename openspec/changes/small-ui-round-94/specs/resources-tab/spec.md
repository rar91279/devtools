## ADDED Requirements

### Requirement: Not in use filter
The search row of Resources SHALL have a chip "Not in use" (`aria-pressed`, title "Show only resources that nothing on the page uses right now") directly before "Framework". Pressed, only rows whose count is known and 0 (a blank cell in the In use column) SHALL be listed, combined with Framework and the text filter. Its state SHALL persist. When it alone empties the list, the list SHALL say so and offer "Show all resources", which takes the chip back.

#### Scenario: Only unused [unit]
- **WHEN** `user-card` is used twice and `old-banner` 0 times and the chip is pressed
- **THEN** only `old-banner` is listed and the status bar counts one resource

#### Scenario: Nothing unused [unit]
- **WHEN** every listed resource is in use and the chip is pressed
- **THEN** the list says "Every resource shown here is in use." with "Show all resources"

#### Scenario: Only used resources match the text [unit]
- **WHEN** the chip is pressed and the filter `card` matches only resources in use
- **THEN** the list says `No resources that are not in use match "card".` with "Clear filter" and "Show all resources"

#### Scenario: No room for the words [e2e]
- **WHEN** the search row is 280 px wide
- **THEN** the chip shows its icon, as "Components only" does, and keeps its name and title

#### Scenario: Both fixtures [e2e]
- **WHEN** the chip is pressed with Framework on, on the Aurelia 2 and the Aurelia 1 fixture
- **THEN** every listed row reads "not rendered" or "not used"
