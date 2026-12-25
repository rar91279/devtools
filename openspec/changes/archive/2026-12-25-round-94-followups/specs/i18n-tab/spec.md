## ADDED Requirements

### Requirement: Column menu lists what can show
The Keys column menu SHALL list "Untranslated in" only while the panel is narrow enough for that column to show.

#### Scenario: Wide panel [unit]
- **WHEN** the Keys view is 900 px wide and the column menu opens
- **THEN** it has no entry "Untranslated in"

#### Scenario: Narrow panel [unit]
- **WHEN** the Keys view is 400 px wide and the column menu opens
- **THEN** it has the entry and it shows or hides the column
