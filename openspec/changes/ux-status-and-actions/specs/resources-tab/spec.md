## MODIFIED Requirements

### Requirement: Resources counts in the status bar
The status bar SHALL show "N resources" for the listed rows (framework rows only while Framework is on), "N hidden" for the framework rows while Framework is off and hides some, and, while "Filter resources" has text, the match item first. The filter field SHALL have `aria-describedby="status-match"`.

#### Scenario: Filter [unit]
- **WHEN** the user types `card` and one listed resource matches
- **THEN** the status bar reads "1 match" and the unchanged "N resources"
