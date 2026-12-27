## MODIFIED Requirements

### Requirement: Find component without a match
While Find component has text and no component matches, its dropdown SHALL show `No components match "<text>".` in a status region, which is not an option, with a "Clear search" button that empties the field and focuses it.

#### Scenario: No match [unit]
- **WHEN** the user types "zzz" into Find component
- **THEN** the dropdown shows `No components match "zzz".` with `role="status"` and has no option
