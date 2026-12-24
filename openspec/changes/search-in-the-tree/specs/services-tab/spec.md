## MODIFIED Requirements
### Requirement: Text filter
A search input named "Filter services" SHALL filter rows by case-insensitive substring of name or string key, combined with the Framework chip, update tree counts and the count in its search row, and follow `devtools-panel` "One filter field". With the `.*` toggle on (see ui-theme "Filter regular expression toggle") the text SHALL be matched as a regular expression.

#### Scenario: Filter by name
- **WHEN** the user types "auth"
- **THEN** only the `AuthService` option remains and the count in the search row reads "1 match"

#### Scenario: No match
- **WHEN** the filter matches no row
- **THEN** the list shows `No services match "<text>".`

### Requirement: Hidden count without resources
The status bar's "N hidden" SHALL count only rows that the Framework chip hides (the text filter's count is in the search row); resource rows SHALL NOT be counted.

#### Scenario: Resource rows not hidden [unit]
- **WHEN** a container has 2 app, 3 framework and 4 resource rows and Framework is off
- **THEN** the status bar reads "2 services" and "3 hidden"
