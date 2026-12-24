## MODIFIED Requirements

### Requirement: Resources counts in the status bar
The status bar SHALL show "N resources" for the listed rows (framework rows only while Framework is on) and no match count. While Framework is off and hides some, its title SHALL end with "(N hidden)". The filter field's `aria-describedby` SHALL name the count in its search row.

#### Scenario: Filter [unit]
- **WHEN** the user types `card` and one listed resource matches
- **THEN** the search row reads "1 match" and the status bar the unchanged "N resources"

#### Scenario: Hidden by Framework [unit]
- **WHEN** Framework is off and hides 68 resources
- **THEN** its title ends with "(68 hidden)" and the status bar does not say so
