## MODIFIED Requirements

### Requirement: Saved columns
Widths and hidden columns SHALL be saved per table and restored when DevTools opens again. "Reset columns" SHALL restore the table's default widths and show every column except those that are off at first (Start and Average in the Profiler's Ranked list). A column that is off at first SHALL be off until the user shows it, also with settings saved before the column existed. An unreadable saved value SHALL fall back to the defaults.

#### Scenario: Restore after reopening [e2e]
- **WHEN** the user widens the Timeline's Component column, hides Type, closes DevTools and opens it again
- **THEN** the Component column keeps its width and Type stays hidden

#### Scenario: Bad saved value [unit]
- **WHEN** the saved value for `timeline` is not valid JSON or hides the main column
- **THEN** the table shows its default widths and the main column

#### Scenario: Reset columns [unit]
- **WHEN** the user picks "Reset columns" after changing widths and hiding a column
- **THEN** every column that is not off at first shows at its default width and the saved value is the default
