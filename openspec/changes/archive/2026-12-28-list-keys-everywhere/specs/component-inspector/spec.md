## ADDED Requirements

### Requirement: Arrows run through Computed
ArrowDown and ArrowUp SHALL move through all rows of the Computed section as through the rows of Properties, across its getters, and in the same way across the attributes of Custom attributes. Aurelia 1 and Aurelia 2.

#### Scenario: Next getter [unit]
- **WHEN** the last row of one getter has the focus and the user presses ArrowDown
- **THEN** the row of the next getter has the focus
