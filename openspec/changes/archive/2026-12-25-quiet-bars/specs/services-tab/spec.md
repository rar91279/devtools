## MODIFIED Requirements

### Requirement: Counts with units
Container tree rows SHALL show their count as "<n> services", except a container whose own registrations are all framework ones, which SHALL read "framework only" while the Framework chip is off and the filter is empty. The status bar SHALL show "<n> services" for the selected container; while the Framework chip hides some, its title SHALL end with "(<m> hidden)"; the list SHALL have no header row.

#### Scenario: Filtered root [unit]
- **WHEN** the root container has 185 registrations, 11 of them app ones, and Framework is off
- **THEN** the status bar reads "11 services", the Framework chip's title ends with "(174 hidden)", and no `.services-header` exists

#### Scenario: Framework only [unit]
- **WHEN** a component container holds only a framework event aggregator, Framework is off and the filter is empty
- **THEN** its tree row reads "framework only", and with Framework on it reads "1 service"

### Requirement: Hidden count without resources
The "N hidden" in the Framework chip's title SHALL count only rows that the Framework chip hides (the text filter's count is in the search row); resource rows SHALL NOT be counted.

#### Scenario: Resource rows not hidden [unit]
- **WHEN** a container has 2 app, 3 framework and 4 resource rows and Framework is off
- **THEN** the status bar reads "2 services" and the chip's title ends with "(3 hidden)"
