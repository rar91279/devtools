## MODIFIED Requirements
### Requirement: Resources counts in the status bar
The status bar SHALL show "N resources" for the listed rows (framework rows only while Framework is on), "N hidden" for the framework rows while Framework is off and hides some, and no match count. The filter field's `aria-describedby` SHALL name the count in its search row.

#### Scenario: Filter [unit]
- **WHEN** the user types `card` and one listed resource matches
- **THEN** the status bar reads "1 match" and the unchanged "N resources"

### Requirement: Resources filter and counts
The "Filter resources" field SHALL follow `devtools-panel` "One filter field" (regex toggle, "N matches" announcement, Esc to clear and then to the list). The status bar SHALL show "N resources" for the listed rows; the match count SHALL stand in the search row.

#### Scenario: Regex [unit]
- **WHEN** the user turns on the regex toggle and types `^user-`
- **THEN** only resources whose name starts with `user-` are listed and the count in the search row counts them
